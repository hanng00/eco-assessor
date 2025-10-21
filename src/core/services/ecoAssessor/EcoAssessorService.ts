import { ProductLifecycle } from "../../domain/ProductLifecycle";
import { AttributeMapper } from "../../ports/AttributeMapper";
import { EcoDbProvider } from "../../ports/EcoDbProvider";

import { multiplyFactors, sumImpacts } from "./utils";

import { ProductEcoAssessment } from "@/core/domain/ProductEcoAssessment";
import { EndOfLifeAssessor } from "./assessors/EndOfLifeAssessor";
import { ManufacturingAssessor } from "./assessors/ManufacturingAssessor";
import { MaterialAssessor } from "./assessors/MaterialAssessor";
import { TransportAssessor } from "./assessors/TransportAssessor";

/**
 * Orchestrator:
 * - Run MaterialAssessor -> ManufacturingAssessor -> TransportAssessor -> EndOfLifeAssessor
 * - Aggregate totals, compute per-item and per-kg, set shares, assign grade, and build traceability
 */
export class EcoAssessorService {
  private materialAssessor: MaterialAssessor;
  private manufacturingAssessor: ManufacturingAssessor;
  private transportAssessor: TransportAssessor;
  private endOfLifeAssessor: EndOfLifeAssessor;

  constructor(
    attributeMapper: AttributeMapper,
    private readonly ecoDbProvider: EcoDbProvider
  ) {
    this.materialAssessor = new MaterialAssessor(
      attributeMapper,
      ecoDbProvider
    );
    this.manufacturingAssessor = new ManufacturingAssessor(
      ecoDbProvider,
      attributeMapper
    );
    this.transportAssessor = new TransportAssessor(ecoDbProvider);
    this.endOfLifeAssessor = new EndOfLifeAssessor(
      ecoDbProvider,
      attributeMapper
    );
  }

  async assess(
    lifecycle: ProductLifecycle,
    config: { methodology: string }
  ): Promise<ProductEcoAssessment> {
    const breakdown = await this.buildBreakdownAssessment(lifecycle);
    const totals = this.buildTotals(breakdown, lifecycle.identity.massG);

    return {
      lifecycleReference: {
        sku: lifecycle.identity.sku || lifecycle.identity.name,
      },
      assessmentConfig: {
        methodology: config.methodology,
        ecoDbVersion: await this.ecoDbProvider.getVersion(),
        ecoDbProvider: this.ecoDbProvider.getName(),
      },
      breakdown,
      totals,
      createdAt: new Date().toISOString(),
    };
  }

  private async buildBreakdownAssessment(
    lifecycle: ProductLifecycle
  ): Promise<ProductEcoAssessment["breakdown"]> {
    console.log("Building breakdown assessment...");
    // 1. Materials
    console.log("Assessing materials...");
    const materialsImpact = await this.materialAssessor.assess(lifecycle);
    if (!materialsImpact) throw new Error(`No materials impact found`);

    // 2. Manufacturing
    console.log("Assessing manufacturing...");
    const manufacturingImpact = await this.manufacturingAssessor.assess(
      lifecycle
    );
    if (!manufacturingImpact) throw new Error(`No manufacturing impact found`);

    // 3. Transport
    console.log("Assessing transport...");
    const transportImpact = await this.transportAssessor.assess(lifecycle);

    // 4. End-of-life - pass material mapping results so EoL can use material ecoDbIds
    console.log("Assessing end-of-life...");
    const eolImpact = await this.endOfLifeAssessor.assess(
      lifecycle,
      materialsImpact
    );
    if (!eolImpact) throw new Error(`No end-of-life impact found`);

    console.log("Build breakdown assessment complete");
    return {
      materials: materialsImpact,
      manufacturing: manufacturingImpact,
      transport: transportImpact,
      endOfLife: eolImpact,
    };
  }

  private buildTotals(
    breakdown: ProductEcoAssessment["breakdown"],
    massG: number
  ): ProductEcoAssessment["totals"] {
    console.log("Building totals...");
    const perItem = sumImpacts([
      breakdown.materials.total,
      breakdown.manufacturing.total,
      breakdown.transport.total,
      breakdown.endOfLife.total,
    ]);
    const productWeightKg = massG / 1000;
    return {
      perKg: multiplyFactors(perItem, 1 / productWeightKg),
      perItem,
    };
  }
}
