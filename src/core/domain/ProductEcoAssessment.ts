import { z } from "zod";
import { DataSourceSchema, ImpactMetricsSchema } from "./EcoDbEntry";
import { EolTypeSchema } from "./ProductLifecycle";

/**
 * ---------------------------
 * Mapping Reference + Metadata
 * ---------------------------
 */
export const MappingReferenceSchema = z.object({
  ecoDbId: z.string().nullable().describe("Resolved eco database ID"),
  ecoDbName: z
    .string()
    .nullable()
    .describe("Resolved eco database human-readable name"),
  dataSource: DataSourceSchema.describe("Source for this mapping reference"),
});

export const MappingMetadataSchema = z.object({
  method: z.enum(["exact_match", "llm_mapped", "human_verified", "default"]),
  rationale: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
  mappedBy: z.string().optional(),
  mappedAt: z.string().optional(),
});

export const MappingSchema = z.object({
  reference: MappingReferenceSchema,
  metadata: MappingMetadataSchema,
});

/**
 * ---------------------------
 * Base Stage Schema
 * ---------------------------
 */
export const StageImpactBaseSchema = z.object({
  total: ImpactMetricsSchema,
});

/**
 * ---------------------------
 * Materials Stage
 * ---------------------------
 */
export const MaterialImpactItemSchema = z.object({
  materialId: z
    .string()
    .describe("Links to ProductLifecycle.components[].materials[].id"),
  massG: z.number().positive().describe("Mass of the material in grams"),
  impact: ImpactMetricsSchema.nullable().describe(
    "Impact of the material. Null if mapping couldn't be resolved."
  ),
  mapping: MappingSchema.nullable().describe(
    "Mapping of the material. Null if mapping couldn't be resolved."
  ),
});

export const MaterialsImpactSchema = StageImpactBaseSchema.extend({
  items: MaterialImpactItemSchema.array(),
});

/**
 * ---------------------------
 * Manufacturing Stage
 * ---------------------------
 */
export const ManufacturingImpactItemSchema = z.object({
  componentId: z
    .string()
    .describe("References ProductLifecycle.components[].id"),
  impact: ImpactMetricsSchema.nullable().describe(
    "Impact of manufacturing this component. Null if mapping couldn't be resolved."
  ),
  mappings: MappingSchema.array()
    .nullable()
    .describe(
      "Mappings of the manufacturing process. Null if mapping couldn't be resolved."
    )
    .optional(),
});

export const ManufacturingImpactSchema = StageImpactBaseSchema.extend({
  items: ManufacturingImpactItemSchema.array(),
});

/**
 * ---------------------------
 * Transport Stage
 * ---------------------------
 */
export const TransportCalculationDetailsSchema = z.object({
  payloadKg: z.number().describe("Payload mass in kilograms"),
  payloadVolumeM3: z.number().describe("Payload volume in cubic meters"),
  densityKgPerM3: z.number().describe("Calculated density (kg/m³)"),
  calculationMethod: z
    .enum(["weight-based", "volume-based"])
    .describe("Method selected based on 320 kg/m³ density threshold"),
  methodEcoDbId: z
    .string()
    .describe("EcoDB ID of the specific method used (weight or volume)"),
  distanceKm: z.number().describe("Transport distance in kilometers"),
});

export const TransportLegImpactItemSchema = z.object({
  legId: z.string().describe("Links to ProductLifecycle.transport.legs[].id"),
  impact: ImpactMetricsSchema.nullable().describe(
    "Impact of this transport leg. Null if mapping couldn't be resolved."
  ),
  mappings: z
    .array(MappingSchema)
    .describe(
      "Mappings for this transport leg: [0] transport mode, [1] calculation method"
    ),
  calculationDetails: TransportCalculationDetailsSchema.describe(
    "Deterministic calculation details for full traceability"
  ),
});

export const TransportImpactSchema = StageImpactBaseSchema.extend({
  items: TransportLegImpactItemSchema.array().nullable(),
});

/**
 * ---------------------------
 * End-of-Life Stage
 * ---------------------------
 */
export const EolTypeMappingSchema = z
  .object({
    eolType: EolTypeSchema,
    share: z
      .number()
      .min(0)
      .max(1)
      .describe("Proportion of this EOL type in the mix"),

    impactPerKg: ImpactMetricsSchema.nullable().describe(
      "Impact profile per kg for this EOL type. Null if mapping failed."
    ),

    mapping: MappingSchema.nullable().describe(
      "Mapping to eco database entry for this EOL type. Null if mapping failed."
    ),
  })
  .describe("Impact of a single EOL type in the mix");

export const EndOfLifeImpactItemSchema = z.object({
  materialId: z
    .string()
    .describe("References ProductLifecycle.components[].materials[]"),
  mixSource: z
    .enum(["custom", "regional_default"])
    .describe(
      "Whether mix came from customMix or was derived from disposalRegion"
    ),
  eolTypeMappings: EolTypeMappingSchema.array().describe(
    "Mappings for each EOL type in the mix"
  ),
  impact: ImpactMetricsSchema.nullable().describe(
    "Impact of end-of-life for this material. Null if mapping couldn't be resolved."
  ),
  mapping: MappingSchema.describe("Mapping from input data to a mix source."),
});

export const EndOfLifeImpactSchema = StageImpactBaseSchema.extend({
  items: EndOfLifeImpactItemSchema.array(),
});

/**
 * ---------------------------
 * Product Eco Assessment
 * ---------------------------
 */
export const ProductEcoAssessmentSchema = z.object({
  lifecycleReference: z.object({
    sku: z.string(),
    lifecycleVersion: z.number().optional(),
  }),
  breakdown: z.object({
    materials: MaterialsImpactSchema,
    manufacturing: ManufacturingImpactSchema,
    transport: TransportImpactSchema,
    endOfLife: EndOfLifeImpactSchema,
  }),
  totals: z.object({
    perKg: ImpactMetricsSchema,
    perItem: ImpactMetricsSchema,
  }),
  assessmentConfig: z.object({
    methodology: z.string(),
    ecoDbVersion: z.string(),
    ecoDbProvider: z.string(),
  }),
  createdAt: z.string(), // ISO string
});

export type Mapping = z.infer<typeof MappingSchema>;

export type ProductEcoAssessment = z.infer<typeof ProductEcoAssessmentSchema>;
export type ImpactMetrics = z.infer<typeof ImpactMetricsSchema>;
export type MaterialsImpact = z.infer<typeof MaterialsImpactSchema>;
export type ManufacturingImpact = z.infer<typeof ManufacturingImpactSchema>;
export type TransportImpact = z.infer<typeof TransportImpactSchema>;
export type EolTypeMapping = z.infer<typeof EolTypeMappingSchema>;
export type EndOfLifeImpact = z.infer<typeof EndOfLifeImpactSchema>;
export type DataSource = z.infer<typeof DataSourceSchema>;
