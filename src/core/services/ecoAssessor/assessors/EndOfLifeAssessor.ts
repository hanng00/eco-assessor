import {
  EndOfLifeImpact,
  EolTypeMapping,
  Mapping,
  MaterialsImpact,
} from "@/core/domain/ProductEcoAssessment";
import { EndOfLife, ProductLifecycle } from "@/core/domain/ProductLifecycle";
import { AttributeMapper, MappingResult } from "@/core/ports/AttributeMapper";
import { EcoDbProvider } from "@/core/ports/EcoDbProvider";
import { multiplyFactors, sumImpacts, zeroImpact } from "../utils";

/**
 * EndOfLifeAssessor
 *
 * Strategy:
 * - Accept material mapping results from MaterialAssessor (if provided) to know ecoDbIds.
 * - For each material/component, use customScenario if present on lifecycle.endOfLife
 *   OR ask ecoDbProvider.getRegionalEolMix(materialEcoDbId, disposalRegion)
 * - Normalize shares to sum 1 if necessary
 * - For each EoL route, fetch EolTypeFactors and multiply per kg
 */
export class EndOfLifeAssessor {
  constructor(
    private readonly ecoDbProvider: EcoDbProvider,
    private readonly attributeMapper: AttributeMapper
  ) {}

  /**
   * DOCS
   *  */
  async assess(
    lifecycle: ProductLifecycle,
    materialImpact: MaterialsImpact
  ): Promise<EndOfLifeImpact | null> {
    const items: EndOfLifeImpact["items"] = [];

    // Iterate over materials in the life
    for (const materialItem of materialImpact.items) {
      const item = await this.assessEolImpactOfMaterial(
        materialItem,
        lifecycle.endOfLife
      );
      if (!item) continue;

      items.push(item);
    }

    // Compute the total EOL-impact by summing the impacts of all items
    const validImpacts = items
      .map((i) => i.impact)
      .filter((i): i is NonNullable<typeof i> => i !== null);
    if (validImpacts.length === 0) return null;

    const total = sumImpacts(validImpacts);
    return { items, total };
  }

  async assessEolImpactOfMaterial(
    materialItem: MaterialsImpact["items"][number],
    endOfLife: EndOfLife
  ): Promise<EndOfLifeImpact["items"][number] | null> {
    const materialEcoDbId = materialItem.mapping?.reference.ecoDbId;
    if (!materialEcoDbId) {
      console.warn(
        `No materialEcoDbId found for ${JSON.stringify(materialItem)}. Skipping`
      );
      return null;
    }

    // Construct the EOL Impact profile for the material + end-of-life spec.
    const eolImpactProfile = await this.deriveEolTypeMappings(
      endOfLife,
      materialEcoDbId
    );
    if (!eolImpactProfile) {
      console.warn("No EOL impact profile found");
      return null;
    }

    // Reduce to a unified impact profile with weights pre-weighted
    const unifiedImpactProfile = eolImpactProfile.eolTypeMappings.reduce(
      (acc, curr) => {
        if (!curr.impactPerKg) {
          console.warn(
            `No impact profile found for ecoDbId: ${curr.mapping?.reference.ecoDbId}. Skipping.`
          );
          return acc;
        }
        return sumImpacts([acc, multiplyFactors(curr.impactPerKg, curr.share)]);
      },
      zeroImpact()
    );

    // Compute the EndOfLifeImpact item
    const materialMassKg = materialItem.massG / 1000;
    const impact = multiplyFactors(unifiedImpactProfile, materialMassKg);
    return {
      materialId: materialItem.materialId,
      impact,
      mapping: eolImpactProfile.mixSourceMapping,
      eolTypeMappings: eolImpactProfile.eolTypeMappings,
      mixSource: eolImpactProfile.mixSource,
    };
  }

  /**
   * Assess End-of-life Mappings
   *
   * This can be done in two ways. Using a (1) regional EOL mix estimate, or a (2) provided custom scenario.
   *
   * (1) Regional EOL Mix
   * - A regional EOL mix is pre-constructed estimate provided by the eco db. It maps (region, materialId) -> a mix of EOL scenarios.
   * - the EOL mix is then used to create a weighted impact profile of EOL eco-costs; the consumer of this method
   * - only needs to scale the profile by the material weight.
   *
   * (2) Custom scenario
   * - Here, the EOL mix is already provided. This would be the case if the product is only sold to one buyer, with a
   * - 100% certainty of it's end-of-life. Very rare but still possible.
   * - This EOL mix is then used in the same way as above to collapse a single impact profile.
   *  */
  private async deriveEolTypeMappings(
    endOfLife: EndOfLife,
    materialEcoDbId: string
  ): Promise<{
    eolTypeMappings: EolTypeMapping[];
    mixSourceMapping: Mapping;
    mixSource: "regional_default" | "custom";
  } | null> {
    const { disposalRegion, customScenario } = endOfLife;

    if (!customScenario) {
      // (2) Regional EOL Mix: Derive an EOL mix from the disposal region
      // a) Map our domain region (e.g. 'Europe') to an appropriate eco database region ID
      const region = await this.resolveDataset(
        { disposalRegion },
        this.ecoDbProvider.searchEolRegions.bind(this.ecoDbProvider),
        { text: disposalRegion, limit: 5 },
        "You are mapping a disposal region to an eco database entry for environmental impact assessment. Consider: - The disposal region",
        `No disposal region found for ${disposalRegion}`
      );
      if (!region) {
        console.warn(`No disposal region found for ${disposalRegion}`);
        return null;
      }

      const regionalEolMix = await this.ecoDbProvider.getRegionalEolMix(
        materialEcoDbId,
        region.selected.ecoDbId
      );
      if (!regionalEolMix) {
        console.warn(`No regional EOL mix found for ${disposalRegion}. Mapped region: ${region?.selected.displayName}`);
        return null;
      }

      // b) Map the EOL mix into a unified EOL type impact profile
      //    Iterate over shares, fetch the EcoDbEntry, add it to the array of
      //    EolTypeImpact
      const eolTypeMappings: EolTypeMapping[] = [];
      for (const share of regionalEolMix.shares) {
        const eolImpactProfile = await this.ecoDbProvider.getEolType(
          share.eolEcoDbId
        );
        if (!eolImpactProfile) {
          console.warn(
            `No impact profile found for ecoDbId: ${share.eolEcoDbId}. Skipping.`
          );
          continue;
        }

        eolTypeMappings.push({
          eolType: share.eolType,
          share: share.share,
          impactPerKg: eolImpactProfile.perKg,
          mapping: {
            reference: {
              ecoDbId: eolImpactProfile.ecoDbId,
              ecoDbName: eolImpactProfile.name,
              dataSource: eolImpactProfile.source,
            },
            metadata: {
              method: "exact_match",
              mappedAt: new Date().toISOString(),
            },
          },
        });
      }

      const mixSourceMapping: Mapping = {
        metadata: {
          method: "llm_mapped",
          confidence: region.mapping.confidence,
          rationale: region.mapping.rationale,
          mappedAt: new Date().toISOString(),
          mappedBy: this.attributeMapper.getModelName(),
        },
        reference: {
          ecoDbId: region.selected.ecoDbId,
          ecoDbName: region.selected.displayName,
          dataSource: region.selected.source,
        },
      };

      return {
        eolTypeMappings,
        mixSourceMapping,
        mixSource: "regional_default",
      };
    } else {
      // (1) Custom EOL Mix: Use the custom scenario
      throw new Error("Custom EOL mix not implemented");
    }
  }

  private async resolveDataset<T>(
    context: Record<string, any>,
    searchFn: (params: any) => Promise<T[]>,
    searchParams: any,
    description: string,
    warnLabel: string
  ): Promise<{ selected: T; mapping: MappingResult } | null> {
    const candidates = await searchFn(searchParams);
    if (candidates.length === 0) {
      console.warn(`No candidates found for ${warnLabel}`);
      return null;
    }

    const mapping = await this.attributeMapper.map(
      context,
      candidates.map((e: any) => ({ id: e.ecoDbId, data: e })),
      description
    );

    if (!mapping) {
      console.warn(`No mapping selected for ${warnLabel}`);
      return null;
    }

    const selected = candidates.find((e: any) => e.ecoDbId === mapping.id);
    if (!selected) {
      console.warn(`Mapped ID not found among candidates for ${warnLabel}`);
      return null;
    }

    return { selected: selected as T, mapping: mapping as MappingResult };
  }
}
