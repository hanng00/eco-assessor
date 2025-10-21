import { z } from "zod";
import { EolTypeSchema } from "./ProductLifecycle";

/**
 * ---------------------------
 * Impact Metrics
 *
 * Values are in absolute terms, not per kg or per MJ. Per Kg will have to be derived on the fly.
 * Parent key can of course denote 'perKg: ImactMetricsSchema', rendering it obvious that the values are per kg.
 * ---------------------------
 */
export const ImpactMetricsSchema = z.object({
  // Primary metrics
  carbonFootprintKgCo2eq: z
    .number()
    .describe("Carbon footprint in kg CO2 equivalent"),
  ecoCostEur: z.number().describe("Total eco-cost in EUR"),

  // Eco-cost breakdown (Pickler/IDEMAT methodology)
  ecoCostBreakdown: z.object({
    climateChange: z
      .number()
      .describe("Climate change impact (ecoCostCarbonFootprint)"),
    ecosystems: z.number().describe("Ecosystem impact (ecoCostEcoSystems)"),
    humanHealth: z
      .number()
      .describe("Human health impact (ecoCostHumanHealth)"),
    resourceScarcity: z
      .number()
      .describe("Resource scarcity impact (ecoCostResourceScarcity)"),
  }),

  // ESRS alignment (European Sustainability Reporting Standards)
  esrs: z
    .object({
      e1ClimateChange: z.number().describe("ESRS E1: Climate change"),
      e2Pollution: z.number().describe("ESRS E2: Pollution"),
      e3WaterMarine: z.number().describe("ESRS E3: Water and marine resources"),
      e4Biodiversity: z
        .number()
        .describe("ESRS E4: Biodiversity and ecosystems"),
      e5ResourceUse: z
        .number()
        .describe("ESRS E5: Resource use and circular economy"),
    })
    .optional()
    .describe("European Sustainability Reporting Standards metrics"),
});

/**
 * ---------------------------
 * Data Source
 * ---------------------------
 */
export const DataSourceSchema = z.object({
  name: z.string(),
  version: z.string(),
  sourceLink: z.string().optional(),
  documentation: z.string().optional(),
  type: z
    .enum([
      "material",
      "manufacturing",
      "heatProduction",
      "electricityProduction",
      "transport",
      "eol",
    ])
    .optional(),
  createdAt: z.string().describe("ISO timestamp when the entry was created"),
  updatedAt: z.string().describe("ISO timestamp when the entry was updated"),
});

/**
 * ---------------------------
 * Base EcoDB Entry
 * ---------------------------
 */
export const EcoDbEntryBaseSchema = z.object({
  ecoDbId: z.string(),
  name: z.string(),
  source: DataSourceSchema,
});

/**
 * ---------------------------
 * Material Entry
 * ---------------------------
 */
export const MaterialEcoDbEntrySchema = EcoDbEntryBaseSchema.extend({
  type: z.literal("material"),
  perKg: ImpactMetricsSchema,
});

/**
 * ---------------------------
 * Manufacturing Entry
 * ---------------------------
 */
// This record quantifies the energy intensity of the process, not its direct impact.
// No eco-costs tied to it; but numeric energy consumption per kg of material.
// Converting to eco costs comes from the energy and heat mix
export const ProductionMethodEcoDbEntrySchema = EcoDbEntryBaseSchema.extend({
  type: z.literal("manufacturing"),
  MJPerKg: z
    .number()
    .describe("How much heat energy (MJ) is consumed per mass (kg) of material")
    .nonnegative(),
});

// This dataset quantifies the environmental burden per unit of heat energy.
// It can serve as a building block for processes consuming heat.
export const HeatProductionEcoDbEntrySchema = EcoDbEntryBaseSchema.extend({
  type: z.literal("heatProduction"),
  perMJ: ImpactMetricsSchema, // Impact of heat energy (MJ) per MJ of heat energy
});

// This dataset quantifies the eco-cost of electricity generation from coal per MJ delivered
export const ElectricityProductionEcoDbEntrySchema =
  EcoDbEntryBaseSchema.extend({
    type: z.literal("electricityProduction"),
    perMJ: ImpactMetricsSchema, // Impact of electricity energy (MJ) per MJ of electricity energy
  });

/**
 * ---------------------------
 * Transport Entry
 * ---------------------------
 */
export const TransportCalculationArgsSchema = z.object({
  payloadKg: z.number().nonnegative(),
  payloadVolumeM3: z.number().nonnegative(),
});

export const TransportCalculationResultSchema = z.object({
  impact: ImpactMetricsSchema,
  methodUsed: z.enum(["weight-based", "volume-based"]),
  methodEcoDbId: z.string(),
  densityKgPerM3: z.number(),
});

export const TransportEcoDbEntrySchema = EcoDbEntryBaseSchema.extend({
  type: z.literal("transport"),

  /**
   * Calculates impact per km and returns method selection details
   */
  calculatePerKm: z
    .function()
    .args(TransportCalculationArgsSchema)
    .returns(TransportCalculationResultSchema),
});

/**
 * ---------------------------
 * End-of-Life Entry
 * ---------------------------
 */
export const EolEcoDbEntrySchema = EcoDbEntryBaseSchema.extend({
  type: z.literal("eol"),
  eolType: EolTypeSchema,
  perKg: ImpactMetricsSchema,
});

/**
 * ---------------------------
 * Regional EOL Mix
 * ---------------------------
 */
export const EolRegionSchema = z.object({
  ecoDbId: z.string(),
  displayName: z.string(),
  source: DataSourceSchema
});
export const RegionalEolMixSchema = z.object({
  materialEcoDbId: z.string(),
  regionEcoDbId: z.string(),
  shares: z.array(
    z.object({
      eolEcoDbId: z.string(),
      eolType: EolTypeSchema,
      share: z
        .number()
        .min(0)
        .max(1)
        .describe("Share of this EOL type in the mix"),
    })
  ),
});

/**
 * ---------------------------
 * TypeScript Types
 * ---------------------------
 */
export type ImpactMetrics = z.infer<typeof ImpactMetricsSchema>;
export type DataSource = z.infer<typeof DataSourceSchema>;

export type EcoDbEntryBase = z.infer<typeof EcoDbEntryBaseSchema>;
export type MaterialEcoDbEntry = z.infer<typeof MaterialEcoDbEntrySchema>;
export type ProductionMethodEcoDbEntry = z.infer<
  typeof ProductionMethodEcoDbEntrySchema
>;
export type HeatProductionEcoDbEntry = z.infer<
  typeof HeatProductionEcoDbEntrySchema
>;
export type ElectricityProductionEcoDbEntry = z.infer<
  typeof ElectricityProductionEcoDbEntrySchema
>;
export type TransportCalculationArgs = z.infer<
  typeof TransportCalculationArgsSchema
>;
export type TransportEcoDbEntry = z.infer<typeof TransportEcoDbEntrySchema>;
export type EolEcoDbEntry = z.infer<typeof EolEcoDbEntrySchema>;
export type RegionalEolMix = z.infer<typeof RegionalEolMixSchema>;
export type EolRegion = z.infer<typeof EolRegionSchema>;
