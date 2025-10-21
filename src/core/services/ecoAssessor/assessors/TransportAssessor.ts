import {
  TransportImpact,
  TransportLegImpactItemSchema,
} from "@/core/domain/ProductEcoAssessment";
import { ProductLifecycle, TransportLeg } from "@/core/domain/ProductLifecycle";
import { EcoDbProvider } from "@/core/ports/EcoDbProvider";
import z from "zod";
import { multiplyFactors, sumImpacts } from "../utils";

type TransportLegImpact = z.infer<typeof TransportLegImpactItemSchema>;

/**
 * TransportAssessor
 */
export class TransportAssessor {
  constructor(
    private readonly ecoDbProvider: EcoDbProvider,
  ) {}

  async assess(lifecycle: ProductLifecycle): Promise<TransportImpact> {
    // Iterate over the transport legs, and assess their impact.
    const legs = lifecycle.transport?.legs || [];
    const items: TransportLegImpact[] = [];

    for (const leg of legs) {
      const result = await this.assessTransportLeg(lifecycle, leg);
      if (!result) continue;
      items.push(result);
    }

    const validImpacts = items
      .map((i) => i.impact)
      .filter((i): i is NonNullable<typeof i> => i !== null);

    const total = sumImpacts(validImpacts);

    return { items, total };
  }

  private async assessTransportLeg(
    lifecycle: ProductLifecycle,
    leg: TransportLeg
  ): Promise<TransportLegImpact | null> {
    const transportImpactProfile =
      await this.ecoDbProvider.getTransportCategoryByMode(leg.mode);
    if (!transportImpactProfile) {
      console.warn(`No transport impact profile found for mode: ${leg.mode}`);
      return null;
    }

    // Use the pre-computed payload from the leg (calculated by LifecycleMapper)
    const calculationResult = transportImpactProfile.calculatePerKm({
      payloadKg: leg.payload.massKg,
      payloadVolumeM3: leg.payload.volumeM3,
    });

    // Calculate total impact for this leg
    const impact = multiplyFactors(calculationResult.impact, leg.distanceKm);

    // Log transport calculation details for debugging
    console.log(`Transport leg ${leg.id} calculation:`, {
      mode: leg.mode,
      categoryEcoDbId: transportImpactProfile.ecoDbId,
      methodEcoDbId: calculationResult.methodEcoDbId,
      distanceKm: leg.distanceKm,
      payloadKg: leg.payload.massKg,
      payloadVolumeM3: leg.payload.volumeM3,
      density: `${calculationResult.densityKgPerM3.toFixed(2)} kg/m³`,
      method: calculationResult.methodUsed,
      impactPerKm: {
        ecoCostEur: calculationResult.impact.ecoCostEur.toFixed(6),
        carbonKgCo2eq: calculationResult.impact.carbonFootprintKgCo2eq.toFixed(6),
      },
      totalImpact: {
        ecoCostEur: impact.ecoCostEur.toFixed(6),
        carbonKgCo2eq: impact.carbonFootprintKgCo2eq.toFixed(6),
      },
    });

    // Create two mappings for full traceability:
    // 1. Transport mode/category mapping
    // 2. Calculation method (weight vs volume) mapping
    const mappings = [
      {
        reference: {
          ecoDbId: transportImpactProfile.ecoDbId,
          ecoDbName: transportImpactProfile.name,
          dataSource: transportImpactProfile.source,
        },
        metadata: {
          method: "exact_match" as const,
          rationale: `Transport mode '${leg.mode}' mapped to category`,
          mappedAt: new Date().toISOString(),
          mappedBy: "system",
        },
      },
      {
        reference: {
          ecoDbId: calculationResult.methodEcoDbId,
          ecoDbName: `${transportImpactProfile.name} - ${calculationResult.methodUsed}`,
          dataSource: transportImpactProfile.source,
        },
        metadata: {
          method: "exact_match" as const,
          rationale: `${calculationResult.methodUsed} selected (density: ${calculationResult.densityKgPerM3.toFixed(2)} kg/m³, threshold: 320 kg/m³)`,
          mappedAt: new Date().toISOString(),
          mappedBy: "system",
        },
      },
    ];

    return {
      legId: leg.id,
      impact,
      mappings,
      calculationDetails: {
        payloadKg: leg.payload.massKg,
        payloadVolumeM3: leg.payload.volumeM3,
        densityKgPerM3: calculationResult.densityKgPerM3,
        calculationMethod: calculationResult.methodUsed,
        methodEcoDbId: calculationResult.methodEcoDbId,
        distanceKm: leg.distanceKm,
      },
    };
  }

}
