import {
  ImpactMetrics,
  ManufacturingImpact,
  ManufacturingImpactItemSchema,
  Mapping,
} from "@/core/domain/ProductEcoAssessment";
import {
  Component,
  MaterialItem,
  ProductLifecycle,
} from "@/core/domain/ProductLifecycle";
import { AttributeMapper, MappingResult } from "@/core/ports/AttributeMapper";
import { EcoDbProvider } from "@/core/ports/EcoDbProvider";
import { multiplyFactors, sumImpacts } from "@/core/services/ecoAssessor/utils";
import z from "zod";

type ManufacturingImpactItem = z.infer<typeof ManufacturingImpactItemSchema>;

/**
 * ManufacturingAssessor
 * ---------------------
 * Calculates the impact of transforming materials into components.
 * Uses component-level energy data if available, otherwise falls back
 * to EcoDb defaults per processing method and location.
 */
export class ManufacturingAssessor {
  constructor(
    private readonly ecoDbProvider: EcoDbProvider,
    private readonly attributeMapper: AttributeMapper
  ) {}

  async assess(
    lifecycle: ProductLifecycle
  ): Promise<ManufacturingImpact> {
    const items: ManufacturingImpactItem[] = [];
    for (const component of lifecycle.components) {
      const item = await this.assessComponentManufacturing(component);
      items.push(item);
    }

    // Compute the total manufacturing impact by summing the impacts of all items
    const validImpacts = items
      .map((i) => i.impact)
      .filter((i): i is NonNullable<typeof i> => i !== null);

    // Return empty structure if no valid impacts, instead of null
    if (validImpacts.length === 0) {
      return {
        total: {
          carbonFootprintKgCo2eq: 0,
          ecoCostEur: 0,
          ecoCostBreakdown: {
            climateChange: 0,
            ecosystems: 0,
            humanHealth: 0,
            resourceScarcity: 0,
          },
        },
        items: [],
      };
    }

    const total = sumImpacts(validImpacts);
    return { items, total };
  }

  /**
   * LCA assessment of manufacturing a component consits of
   *
   * 2) Decide on an energy mix for the component processing. If none is provided, use the eco db.
   * 3) Given the energy mix, map energy consumption to eco-cost.
   *  */
  private async assessComponentManufacturing(
    component: Component
  ): Promise<ManufacturingImpactItem> {
    const profiles: ({ impact: ImpactMetrics; mappings: Mapping[] } | null)[] =
      [];
    for (const material of component.materials) {
      const profile = await this.deriveProcessImpactProfile(
        component,
        material
      );
      profiles.push(profile);
    }

    const validImpacts = profiles
      .map((p) => p?.impact)
      .filter((i): i is NonNullable<typeof i> => i !== null);

    const totalImpact =
      validImpacts.length > 0
        ? sumImpacts(validImpacts)
        : {
            carbonFootprintKgCo2eq: 0,
            ecoCostEur: 0,
            ecoCostBreakdown: {
              climateChange: 0,
              ecosystems: 0,
              humanHealth: 0,
              resourceScarcity: 0,
            },
          };

    return {
      componentId: component.id,
      impact: totalImpact,
      mappings: profiles.flatMap((p) => p?.mappings || []),
    };
  }

  private async deriveProcessImpactProfile(
    component: Component,
    material: MaterialItem
  ): Promise<{ impact: ImpactMetrics; mappings: Mapping[] } | null> {
    const { processingLocation, energyMix } = component;

    // 1) Iterate over the processing methods and for each derive the optimal LCI dataset
    const processImpactProfilesResult: {
      selected: any;
      mapping: MappingResult;
    }[] = [];

    for (const pm of material.processingMethods) {
      const result = await this.resolveDataset(
        pm,
        this.ecoDbProvider.searchProductionMethods.bind(this.ecoDbProvider),
        { text: pm.name, limit: 5 },
        `You are mapping a processing method to an eco database entry for environmental impact assessment. Consider: - The processing method - The processing location`,
        `No LCI datasets found for processing method: ${pm.name}`
      );
      if (result) {
        processImpactProfilesResult.push(result);
      }
    }

    if (processImpactProfilesResult.some((p) => p === null)) {
      console.warn(
        `No LCI datasets found for processing methods: ${material.processingMethods
          .map((p) => p.name)
          .join(", ")}`
      );
      return null;
    }

    // 2) Derive energy carrier dataset (regional electricity mix)
    let energyCarrierImpact: ImpactMetrics | null = null;
    if (energyMix) {
      // TODO: Implement energy mix assessment
      throw new Error(
        "Energy impact based on predefined energy mix not implemented yet."
      );
    } else {
      // Convert location object to searchable string
      const locationText = [
        processingLocation.country,
        processingLocation.region,
      ]
        .filter(Boolean)
        .join(" ");

      const energyCarrierDatasetResult = await this.resolveDataset(
        { processingLocation },
        this.ecoDbProvider.searchElectricityProductions.bind(
          this.ecoDbProvider
        ),
        { text: locationText, limit: 5 },
        `You are mapping a processing location to an eco database entry for environmental impact assessment. Consider: - The processing location`,
        `No energy carrier datasets found for processing location: ${JSON.stringify(
          processingLocation
        )}`
      );
      if (!energyCarrierDatasetResult) {
        console.warn(
          `No energy carrier datasets found for processing location: ${JSON.stringify(
            processingLocation
          )}`
        );
        return null;
      }
      const { selected: energyCarrierDataset } = energyCarrierDatasetResult;

      // Map the production method's energy consumption to eco-costs using the energy carrier dataset
      const totalKg = material.massG / 1000;
      const totalEnergyMJ = processImpactProfilesResult.reduce(
        (sum, p) => sum + (p?.selected.MJPerKg || 0) * totalKg,
        0
      );
      energyCarrierImpact = multiplyFactors(
        (energyCarrierDataset as any).perMJ,
        totalEnergyMJ
      );
      if (!energyCarrierImpact) {
        console.warn(
          `No energy carrier impact found for processing location: ${processingLocation}`
        );
        return null;
      }
    }

    // Parse the process method mappings to resurface
    const mappings: Mapping[] = processImpactProfilesResult
      .filter((p) => p !== null)
      .map((p) => ({
        reference: {
          ecoDbId: p.selected.ecoDbId,
          ecoDbName: p.selected.name,
          dataSource: p.selected.source,
        },
        metadata: {
          method: "llm_mapped",
          rationale: p.mapping.rationale,
          confidence: p.mapping.confidence,
          mappedBy: this.attributeMapper.getModelName(),
          mappedAt: new Date().toISOString(),
        },
      }));

    return { impact: energyCarrierImpact, mappings };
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
