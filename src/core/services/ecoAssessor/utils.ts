import { ImpactMetrics } from "@/core/domain/ProductEcoAssessment";

export const zeroImpact = (): ImpactMetrics => {
  return {
    carbonFootprintKgCo2eq: 0,
    ecoCostEur: 0,
    ecoCostBreakdown: {
      climateChange: 0,
      ecosystems: 0,
      humanHealth: 0,
      resourceScarcity: 0,
    },
  };
};

export const multiplyFactors = (
  factors: ImpactMetrics,
  multiplier: number
): ImpactMetrics => {
  return {
    carbonFootprintKgCo2eq: factors.carbonFootprintKgCo2eq * multiplier,
    ecoCostEur: factors.ecoCostEur * multiplier,
    ecoCostBreakdown: {
      climateChange: factors.ecoCostBreakdown.climateChange * multiplier,
      ecosystems: factors.ecoCostBreakdown.ecosystems * multiplier,
      humanHealth: factors.ecoCostBreakdown.humanHealth * multiplier,
      resourceScarcity: factors.ecoCostBreakdown.resourceScarcity * multiplier,
    },
    esrs: factors.esrs
      ? {
          e1ClimateChange: factors.esrs.e1ClimateChange * multiplier,
          e2Pollution: factors.esrs.e2Pollution * multiplier,
          e3WaterMarine: factors.esrs.e3WaterMarine * multiplier,
          e4Biodiversity: factors.esrs.e4Biodiversity * multiplier,
          e5ResourceUse: factors.esrs.e5ResourceUse * multiplier,
        }
      : undefined,
  };
};

export const sumImpacts = (impacts: ImpactMetrics[]): ImpactMetrics => {
  const validImpacts = impacts.filter(
    (impact): impact is ImpactMetrics => impact != null
  );

  if (validImpacts.length === 0) {
    return zeroImpact();
  }

  return validImpacts.reduce<ImpactMetrics>((sum, impact) => {
    return {
      carbonFootprintKgCo2eq:
        sum.carbonFootprintKgCo2eq + impact.carbonFootprintKgCo2eq,
      ecoCostEur: sum.ecoCostEur + impact.ecoCostEur,
      ecoCostBreakdown: {
        climateChange:
          sum.ecoCostBreakdown.climateChange +
          impact.ecoCostBreakdown.climateChange,
        ecosystems:
          sum.ecoCostBreakdown.ecosystems + impact.ecoCostBreakdown.ecosystems,
        humanHealth:
          sum.ecoCostBreakdown.humanHealth +
          impact.ecoCostBreakdown.humanHealth,
        resourceScarcity:
          sum.ecoCostBreakdown.resourceScarcity +
          impact.ecoCostBreakdown.resourceScarcity,
      },
      esrs: impact.esrs
        ? {
            e1ClimateChange:
              (sum.esrs?.e1ClimateChange || 0) + impact.esrs.e1ClimateChange,
            e2Pollution: (sum.esrs?.e2Pollution || 0) + impact.esrs.e2Pollution,
            e3WaterMarine:
              (sum.esrs?.e3WaterMarine || 0) + impact.esrs.e3WaterMarine,
            e4Biodiversity:
              (sum.esrs?.e4Biodiversity || 0) + impact.esrs.e4Biodiversity,
            e5ResourceUse:
              (sum.esrs?.e5ResourceUse || 0) + impact.esrs.e5ResourceUse,
          }
        : sum.esrs,
    };
  }, zeroImpact());
};
