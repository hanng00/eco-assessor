import { MaterialsImpact } from "@/core/domain/ProductEcoAssessment";
import {
  Component,
  MaterialItem,
  ProductLifecycle,
} from "@/core/domain/ProductLifecycle";
import { AttributeMapper } from "@/core/ports/AttributeMapper";
import { EcoDbProvider } from "@/core/ports/EcoDbProvider";
import { multiplyFactors, sumImpacts } from "@/core/services/ecoAssessor/utils";

type MaterialImpactItem = MaterialsImpact["items"][number];
export class MaterialAssessor {
  constructor(
    private readonly attributeMapper: AttributeMapper,
    private readonly ecoDbProvider: EcoDbProvider
  ) {}

  /**
   * The assessment consists of looping over all materials in the components,
   * mapping them to the impact components, and aggregating the results.
   *
   *  */
  async assess(lifecycle: ProductLifecycle): Promise<MaterialsImpact | null> {
    if (lifecycle.components.length === 0) return null;

    const allMaterials = lifecycle.components.flatMap((component, idx) =>
      component.materials.map((material, matIdx) => ({
        materialId: `${idx}-${matIdx}`,
        material,
        component,
      }))
    );

    // Iterate over the materials, and assess their impact
    const items: MaterialImpactItem[] = [];
    for (const { materialId, material, component } of allMaterials) {
      const item = await this.assessSingleMaterial(
        material,
        component,
        materialId
      );
      items.push(item);
    }

    // Aggregate the impact, and return the results
    const total = sumImpacts(
      items.map((i) => i.impact).filter((i) => i !== null)
    );

    return { total, items };
  }

  /**
   * Assess a single material.
   *  */
  private async assessSingleMaterial(
    material: MaterialItem,
    component: Component,
    materialId: string
  ): Promise<MaterialImpactItem> {
    // 1) Source candidates from eco db
    const candidates = await this.ecoDbProvider.searchMaterials({
      text: material.name,
      limit: 10,
    });

    if (!candidates || candidates.length === 0)
      return this.nullImpactItem(materialId);

    // 2) Use an LLM to map the material to the optimal eco db entry
    const source = {
      component,
      material,
    };
    const candidateReference = candidates.map((c) => ({
      id: c.ecoDbId,
      data: c,
    }));
    const mapping = await this.attributeMapper.map(
      source,
      candidateReference,
      "You are mapping a material to an eco database entry for environmental impact assessment. Consider: - Material composition and properties - Production/processing methods - Tags indicating recycled content, certifications, etc. - The processing location and methods may affect which database entry is most accurate"
    );

    if (!mapping) return this.nullImpactItem(materialId);

    // 3) Pick the impact factors from the eco db
    const ecoDbEntry = candidates.find((c) => c.ecoDbId === mapping.id);
    if (!ecoDbEntry) return this.nullImpactItem(materialId);

    const kg = material.massG / 1000;

    return {
      materialId,
      massG: material.massG,
      impact: multiplyFactors(ecoDbEntry.perKg, kg),
      mapping: {
        reference: {
          ecoDbId: mapping.id,
          ecoDbName: mapping.name,
          dataSource: ecoDbEntry.source,
        },
        metadata: {
          rationale: mapping.rationale,
          confidence: mapping.confidence,
          mappedBy: this.attributeMapper.getModelName(),
          mappedAt: new Date().toISOString(),
          method: "llm_mapped",
        },
      },
    };
  }

  private nullImpactItem(materialId: string): MaterialImpactItem {
    return {
      materialId,
      massG: 0,
      impact: null,
      mapping: null,
    } satisfies MaterialImpactItem;
  }
}
