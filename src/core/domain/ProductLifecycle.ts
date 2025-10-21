import { z } from "zod";

/**
 * Physical description of a product's lifecycle
 * Database-agnostic, methodology-agnostic
 * Represents WHAT the product is and its journey through the world
 */

// Identity & Basics
const LocationSchema = z.object({
  country: z
    .string()
    .describe(
      "ISO 3166 name of the country location, e.g. 'Sweden' or 'Poland', NOT 'SE' or 'PL'"
    ),
  region: z
    .string()
    .optional()
    .describe("Region of the location, e.g. 'Stockholm' or 'Krakow'"),
});
export const IdentitySchema = z.object({
  name: z.string().describe("Product name"),
  sku: z.string().describe("Variant SKU."),
  massG: z.coerce
    .number()
    .positive()
    .describe("Mass of one individual product unit in grams"),
  warehouseLocation: LocationSchema.describe(
    "Location of the warehouse where the product is stored. Will be used later to determine the converging transport legs."
  ).optional(),
});

// Packaging Data (GS1 Structure)
const DimensionsSchema = z.object({
  lengthCm: z.coerce.number().positive(),
  widthCm: z.coerce.number().positive(),
  heightCm: z.coerce.number().positive(),
});

export const PackagingDataSchema = z.object({
  product: z
    .object({
      volumeCm3: z.coerce
        .number()
        .positive()
        .optional()
        .describe("Volume in cubic centimeters"),
      dimensions: DimensionsSchema.optional().describe(
        "Physical dimensions of one product unit"
      ),
    })
    .describe("Base product unit information"),
  pack: z
    .object({
      productsPerPack: z
        .number()
        .positive()
        .int()
        .describe(
          "Number of products grouped in one pack. Can also be a single product."
        ),
    })
    .optional()
    .describe(
      "Pack layer - groups products together (e.g., sleeve, inner pack)"
    ),
  case: z
    .object({
      productsPerCase: z
        .number()
        .positive()
        .int()
        .describe("Number of products in one case"),
    })
    .optional()
    .describe(
      "Case layer - holds multiple packs or products (e.g., box, carton)"
    ),
  pallet: z
    .object({
      weightKg: z
        .number()
        .positive()
        .optional()
        .describe("Gross weight of the transport unit (pallet) in kg, including products"),
      productsPerPallet: z
        .number()
        .positive()
        .int()
        .optional()
        .describe("Number of products on one pallet"),
      dimensionsCm: DimensionsSchema.nullish().describe(
        "Dimensions of the assembled pallet in centimeters (not flat/folded). ONLY add this if the pallet is mentioned in the product description."
      ),
    })
    .optional()
    .describe(
      "Pallet layer - carries multiple products or cases for transport or storage. Use transport unit data (gross weight and assembled dimensions)."
    ),
});

// Energy & Processing
export const EnergyMixSchema = z.object({
  nationalMixPercent: z
    .number()
    .min(0)
    .max(100)
    .describe("Percentage from national grid mix"),
  coalPercent: z.number().min(0).max(100).describe("Percentage from coal"),
  offshoreWindPercent: z
    .number()
    .min(0)
    .max(100)
    .describe("Percentage from offshore wind"),
  gasPercent: z
    .number()
    .min(0)
    .max(100)
    .describe("Percentage from natural gas"),
  nuclearPercent: z
    .number()
    .min(0)
    .max(100)
    .describe("Percentage from nuclear"),
  oilPercent: z.number().min(0).max(100).describe("Percentage from oil"),
  hydroPercent: z
    .number()
    .min(0)
    .max(100)
    .describe("Percentage from hydropower"),
  solarPercent: z.number().min(0).max(100).describe("Percentage from solar"),
});

export const EnergySchema = z.object({
  electricityKwh: z
    .number()
    .nonnegative()
    .optional()
    .describe(
      "Total electricity consumed for processing this component in kWh"
    ),
  heatMj: z
    .number()
    .nonnegative()
    .optional()
    .describe("Total heat energy consumed in MJ"),
  energyMix: EnergyMixSchema.optional().describe(
    "Custom energy mix for this component's processing. ONLY use when the actual data from processes or suppliers is available. Omit this field if no custom data is available."
  ),
});

export const ProcessingMethodSchema = z.object({
  name: z
    .string()
    .describe(
      "Process name (e.g., 'extrusion', 'injection molding', 'thermoforming', 'assembly')"
    ),
});

// Materials & Components
export const MaterialItemSchema = z.object({
  id: z
    .string()
    .describe(
      "Internal reference for traceability. Use the sequence 'MAT-1', 'MAT-2', etc."
    ),
  name: z
    .string()
    .describe(
      "Detailed material description, e.g. 'Recycled Paper, FSC certified', 'LDPE film', 'PET bottle, virgin'"
    ),
  massG: z.number().positive().describe("Mass of this material in grams"),
  processingMethods: ProcessingMethodSchema.array()
    .min(1)
    .describe(
      "Processing methods used to convert raw materials into this component"
    ),
});

export const ComponentSchema = z.object({
  id: z
    .string()
    .describe(
      "Internal reference for traceability. Use the sequence 'COMP-1', 'COMP-2', etc."
    ),
  type: z
    .enum(["product", "additional_packaging"])
    .describe(
      "Component type: 'product' for the complete product in its final form, 'additional_packaging' for packaging used to ship, transport, or sell"
    ),
  name: z
    .string()
    .describe(
      "Free-form component name (e.g., 'Paper tube with metal spigot', 'Plastic wrap', 'Wooden pallet')"
    ),
  materials: MaterialItemSchema.array()
    .min(1)
    .describe(
      "Materials that make up this component, each with its net weight. If the component is a composite of multiple materials, you may include multiple materials here. 70% Recycled paper should be modeled as two materials: '70% Recycled Paper' and '30% Virgin Paper' with the massG being the sum of the masses of the individual materials."
    ),
  processingLocation: LocationSchema.describe(
    "Where raw materials are processed into this component (country, region, or city)"
  ),
  energyMix: EnergyMixSchema.optional().describe(
    "Optional custom energy consumption data for this component's processing. If not provided, eco database will estimate based on processing_location."
  ),
});

// Transport / Logistics
export const TransportMode = z.enum([
  "truck_diesel",
  // "truck_diesel_container",
  // "truck_hvo",
  // "truck_hvo_container",
  // "ship_container",
  // "train_diesel",
  // "train_electric",
  "plane_intercontinental",
  "plane_continental",
]);
const TransportPayloadSchema = z.object({
  massKg: z
    .number()
    .nonnegative()
    .describe(
      "Mass of the payload in kilograms on the transport leg. Includes product and packaging."
    ),
  volumeM3: z
    .number()
    .nonnegative()
    .describe(
      "Volume of the payload in cubic meters on the transport leg. Includes product and packaging."
    ),
  componentIds: z
    .string()
    .array()
    .describe("Component IDs that make up the payload on the transport leg."),
});
export const TransportLegSchema = z.object({
  id: z.string().describe("Internal reference for traceability"),
  from: LocationSchema.describe(
    "Origin location. Must be a valid location referenced before in the lifecycle."
  ),
  to: LocationSchema.describe(
    "Destination location. Must be a valid location referenced before in the lifecycle."
  ),
  mode: TransportMode.describe(
    "Transport mode used for this leg. Use your best judgmenet to piece togehter the mode from the from and to locations, taking into account the transport modes that are available."
  ),
  distanceKm: z
    .number()
    .describe(
      "Distance in kilometers (computed deterministically by the RoutePlanner)"
    ),
  // Payload information.
  payload: TransportPayloadSchema.describe(
    "Payload information for the transport leg"
  ),
});

export const TransportSchema = z.object({
  legs: TransportLegSchema.array().describe(
    "All transport movements from processing locations to final destination. Each leg can reference a specific component via component_id."
  ),
});

// End of Life
export const EolTypeSchema = z.enum([
  "incineration",
  "recycling",
  "composting",
  "landfill",
]);
const EolScenarioSchema = z
  .object({
    incineration: z.number().describe("Share going to incineration (0-1)"),
    recycling: z.number().describe("Share going to recycling (0-1)"),
    composting: z.number().describe("Share going to composting (0-1)"),
    landfill: z.number().describe("Share going to landfill (0-1)"),
  })
  .refine((data) => {
    const sum =
      data.incineration + data.recycling + data.composting + data.landfill;
    if (Math.abs(sum - 1) < 0.0001) return true;

    // Normalize shares to sum to 1
    const factor = 1 / sum;
    data.incineration *= factor;
    data.recycling *= factor;
    data.composting *= factor;
    data.landfill *= factor;

    console.log(`Normalized EOL scenario shares from sum ${sum} to 1`);
    return true;
  });

export const EndOfLifeSchema = z.object({
  disposalRegion: z
    .string()
    .describe(
      "Region where product ends its life (e.g., 'Europe', 'North America'). If unsure, fallback to 'Europe'"
    ),
  customScenario: EolScenarioSchema.nullish().describe(
    "Override regional defaults with custom end-of-life scenario. ONLY use when the actual data from processes or suppliers is available. Omit this field if no custom data is available."
  ),
});

export const ProductLifecycleSchema = z.object({
  identity: IdentitySchema.describe(
    "Product identification and basic information including mass of one unit"
  ),
  packagingData: PackagingDataSchema.describe(
    "GS1 packaging structure: product, pack, case, and pallet layers"
  ),
  components: ComponentSchema.array()
    .min(1)
    .describe(
      "Components that make up the product and its packaging. Each component has materials, processing location, and optional energy data."
    ),
  transport: TransportSchema.describe(
    "Transport movements from processing locations to final destination"
  ),
  endOfLife: EndOfLifeSchema.describe(
    "What happens to the product at end of life"
  ),
});

export type ProductLifecycle = z.infer<typeof ProductLifecycleSchema>;
export type Identity = z.infer<typeof IdentitySchema>;
export type PackagingData = z.infer<typeof PackagingDataSchema>;
export type Component = z.infer<typeof ComponentSchema>;
export type MaterialItem = z.infer<typeof MaterialItemSchema>;
export type ProcessingMethod = z.infer<typeof ProcessingMethodSchema>;
export type Energy = z.infer<typeof EnergySchema>;
export type EnergyMix = z.infer<typeof EnergyMixSchema>;
export type TransportMode = z.infer<typeof TransportMode>;
export type TransportLeg = z.infer<typeof TransportLegSchema>;
export type Transport = z.infer<typeof TransportSchema>;

export type EolType = z.infer<typeof EolTypeSchema>;
export type EndOfLife = z.infer<typeof EndOfLifeSchema>;
