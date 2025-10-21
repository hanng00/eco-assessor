import { z } from "zod";

const EcoDbEntity = z.object({
  _id: z.string(),
  type: z.string(),
  ecoDbId: z.string(),
  name: z.string().nullish(), // Must be Nullish. Some are null some are undefined
  displayName: z.string(),
  category: z.string().nullish(), // Must be Nullish. Some are null some are undefined
  idematCategory: z.string().nullish(),
  displayNameIdematCategory: z.string().nullish(),
  value: z.number().optional(),
  unit: z.string().optional(),
  source: z.string().nullish(),
  sourceDisplayName: z.string().nullish(),
  sourceLink: z.string().nullish(),
  eolTypes: z
    .array(
      z.object({
        ecoDbId: z.string(),
        share: z.number(),
        type: z.enum(["INCINERATION_EOL", "COMPOSTING_EOL", "RECYCLING_EOL", "LANDFILL_EOL"]),
      })
    )
    .nullish(),
  tags: z.array(z.string()).nullish(),
  googleMapsCountry: z.string().nullish(),
  googleMapsAdministrativeArea1: z.string().nullish(),
  createdOn: z.string(),
  updatedOn: z.string(),
  displayOrder: z.number().nullish(),
  ecoCostCarbonFootprint: z.number().nullish(),
  ecoCostEcoSystems: z.number().nullish(),
  ecoCostHumanHealth: z.number().nullish(),
  ecoCostResourceScarcity: z.number().nullish(),
  eolSourceDisplayName: z.string().nullish(),
  eolSourceLink: z.string().nullish(),
  googleMapsFormattedAddress: z.string().nullish(),
  dataCategory: z.string().nullish(),
  productionCategory: z.string().nullish(),
  version: z.string(),
  ecoCostEsrsE1: z.number().nullish(),
  ecoCostEsrsE2: z.number().nullish(),
  ecoCostEsrsE3: z.number().nullish(),
  ecoCostEsrsE4: z.number().nullish(),
  ecoCostEsrsE5: z.number().nullish(),
  ecoValuesExist: z.boolean().nullish(),
  isCustom: z.boolean().nullish(),
});

const EcoDbProductCategory = z.object({
  _id: z.string(),
  ecoDbId: z.string(),
  displayName: z.string(),
  displayOrder: z.number(),
  createdOn: z.string(),
  updatedOn: z.string(),
  version: z.string(),
});
const EcoDbProductIndustry = z.object({
  _id: z.string(),
  ecoDbId: z.string(),
  displayName: z.string(),
  displayOrder: z.number(),
  createdOn: z.string(),
  updatedOn: z.string(),
  version: z.string(),
});
const EcoDbTransportCategory = z.union([
  z.object({
    _id: z.string(),
    ecoDbId: z.string(),
    displayName: z.string(),
    methodIds: z.array(z.string()),
    createdOn: z.string(),
    updatedOn: z.string(),
    sourceDisplayName: z.string(),
    sourceLink: z.string(),
    displayOrder: z.number(),
    version: z.string(),
  }),
  z.object({
    _id: z.string(),
    ecoDbId: z.string(),
    displayName: z.string(),
    displayOrder: z.number(),
    methodIds: z.array(z.string()),
    sourceDisplayName: z.string(),
    sourceLink: z.string(),
    createdOn: z.string(),
    updatedOn: z.string(),
    version: z.string(),
  }),
]);

const EcoDBDefaultProductionMethod = z.object({
  _id: z.string(),
  ecoDbId: z.string(),
  productionMethodEcoDbId: z.string(),
  productionCategories: z.array(z.string()),
  createdOn: z.string(),
  updatedOn: z.string(),
  version: z.string(),
});

const EcoDbLocation = z.object({
  _id: z.string(),
  ecoDbId: z.string(),
  displayName: z.string(),
  eolRegionEnabled: z.boolean(),
  createdOn: z.string(),
  updatedOn: z.string(),
  version: z.string(),
});

const EcoDbEOLMixEntity = z.object({
  _id: z.string(),
  ecoDbId: z.string(),
  regionEcoDbIds: z.array(z.string()),
  materialEcoDbId: z.string(),
  eolTypes: z.array(
    z.object({ 
      ecoDbId: z.string(), 
      share: z.number(), 
      type: z.enum(["INCINERATION_EOL", "COMPOSTING_EOL", "RECYCLING_EOL", "LANDFILL_EOL"])
    })
  ),
  sourceDisplayName: z.string(),
  sourceLink: z.string(),
  createdOn: z.string(),
  updatedOn: z.string(),
  version: z.string(),
});

export const EcoDbSchema = z.object({
  ecoDbEntities: EcoDbEntity.array(),
  ecoDbProductCategories: EcoDbProductCategory.array(),
  ecoDbProductIndustries: EcoDbProductIndustry.array(),
  ecoDbTransportCategories: EcoDbTransportCategory.array(),
  ecoDbDefaultProductionMethods: EcoDBDefaultProductionMethod.array(),
  ecoDbLocations: EcoDbLocation.array(),
  ecoDbEOLMixEntities: EcoDbEOLMixEntity.array(),
});

export type EcoDb = z.infer<typeof EcoDbSchema>;
