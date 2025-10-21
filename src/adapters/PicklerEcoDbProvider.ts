import {
  DataSource,
  ElectricityProductionEcoDbEntry,
  EolEcoDbEntry,
  EolRegion,
  HeatProductionEcoDbEntry,
  ImpactMetrics,
  MaterialEcoDbEntry,
  ProductionMethodEcoDbEntry,
  RegionalEolMix,
  TransportCalculationArgs,
  TransportEcoDbEntry,
} from "@/core/domain/EcoDbEntry";
import { TransportMode } from "@/core/domain/ProductLifecycle";
import { EcoDbProvider, SearchQuery } from "@/core/ports/EcoDbProvider";
import { S3Client } from "@aws-sdk/client-s3";
import { search } from "fast-fuzzy";
import { EcoDb } from "./PicklerEcoDbProvider.schema";
import {
  EcoDbDataSource,
  FileEcoDbDataSource,
  S3EcoDbDataSource,
} from "./persistence/EcoDbDataSource";

const NAME = "Pickler IDEMAT";
const VERSION = "1.0.0";

const DEFAULT_THRESHOLD = 0.3;

export class PicklerEcoDbProvider implements EcoDbProvider {
  private constructor(
    private ecoDb: EcoDb,
    private name: string = NAME,
    private version: string = VERSION
  ) {}

  getName(): string {
    return this.name;
  }

  async getVersion(): Promise<string> {
    return this.version;
  }

  // Factor Lookups (by exact ecoDbId)
  async getMaterial(ecoDbId: string): Promise<MaterialEcoDbEntry | undefined> {
    const entity = this.ecoDb.ecoDbEntities.find(
      (e) => e.ecoDbId === ecoDbId && e.type === "material"
    );

    if (!entity) return undefined;

    return this.mapEntityToMaterialEntry(entity);
  }

  async getProductionMethod(
    ecoDbId: string
  ): Promise<ProductionMethodEcoDbEntry | undefined> {
    const entity = this.ecoDb.ecoDbEntities.find(
      (e) => e.ecoDbId === ecoDbId && e.type === "production"
    );

    if (!entity) return undefined;

    return this.mapEntityToProductionMethodEntry(entity);
  }

  async getHeatProduction(
    ecoDbId: string
  ): Promise<HeatProductionEcoDbEntry | undefined> {
    throw new Error("'getHeatProduction' is not implemented");
  }

  async getElectricityProduction(
    ecoDbId: string
  ): Promise<ElectricityProductionEcoDbEntry | undefined> {
    const entity = this.ecoDb.ecoDbEntities.find(
      (e) => e.ecoDbId === ecoDbId && e.type === "electricityProduction"
    );
    if (!entity) return undefined;
    return this.mapEntityToElectricityProductionEntry(entity);
  }

  /**
   * Returns transport category factors with density-based calculation logic.
   *
   * LCA Logic:
   * - Uses 320 kg/m³ density threshold to select calculation method
   * - Dense payloads (≥320 kg/m³): Weight-based calculation (t·km)
   * - Light payloads (<320 kg/m³): Volume-based calculation (m³·km)
   * - Applies eco-cost values from IDEMAT database with 0.15 €/kg CO2e conversion
   * - Returns calculation function for per-km impact assessment
   */
  async getTransportCategory(
    ecoDbId: string
  ): Promise<TransportEcoDbEntry | undefined> {
    const category = this.ecoDb.ecoDbTransportCategories.find(
      (c) => c.ecoDbId === ecoDbId
    );

    if (!category) return undefined;

    // Get the transport methods for this category
    const ecoDbEntities = this.ecoDb.ecoDbEntities.filter(
      (e) => category.methodIds.includes(e.ecoDbId) && e.type === "transport"
    );
    const weightMethod = ecoDbEntities.find((e) => e.category === "Weight");
    const volumeMethod = ecoDbEntities.find((e) => e.category === "Volume");

    if (!weightMethod || !volumeMethod) {
      console.warn(
        `No weight or volume method found for transport category: ${ecoDbId}`
      );
      return undefined;
    }

    return {
      ecoDbId: category.ecoDbId,
      type: "transport",
      name: category.displayName,
      calculatePerKm: this.createTransportCalculationFunction(
        weightMethod,
        volumeMethod
      ),
      source: this.createDataSource(category, "transport"),
    };
  }

  async getTransportCategoryByMode(
    mode: TransportMode
  ): Promise<TransportEcoDbEntry | undefined> {
    const modeToEcoDbId: Record<TransportMode, string> = {
      // unspecified: "TCAT.008",
      truck_diesel: "TCAT.006",
      // truck_diesel_container: "TCAT.005",
      // truck_hvo: "TCAT.009",
      // truck_hvo_container: "TCAT.010",
      // ship_container: "TCAT.007",
      // train_diesel: "TCAT.003",
      // train_electric: "TCAT.004",
      plane_intercontinental: "TCAT.002",
      plane_continental: "TCAT.001",
    };
    const ecoDbId = modeToEcoDbId[mode];
    if (!ecoDbId) {
      console.warn(`No EcoDB mapping for transport mode: ${mode}`);
      return undefined;
    }

    return this.getTransportCategory(ecoDbId);
  }

  // Search Methods (for mapping - returns filtered candidates)
  async searchMaterials(query: SearchQuery): Promise<MaterialEcoDbEntry[]> {
    const limit = query.limit || 10;
    const searchText = query.text.toLowerCase();

    const allMaterials = this.ecoDb.ecoDbEntities.filter(
      (e) => e.type === "material"
    );

    const filtered = this.fuzzySearchEntities(allMaterials, searchText);

    return filtered
      .slice(0, limit)
      .map((entity) => this.mapEntityToMaterialEntry(entity));
  }

  async searchProductionMethods(
    query: SearchQuery
  ): Promise<ProductionMethodEcoDbEntry[]> {
    const { text, limit } = query;

    const allProduction = this.ecoDb.ecoDbEntities.filter(
      (e) => e.type === "production"
    );

    const filtered = this.fuzzySearchEntities(allProduction, text);

    return filtered
      .slice(0, limit)
      .map((entity) => this.mapEntityToProductionMethodEntry(entity));
  }

  async searchHeats(query: SearchQuery): Promise<HeatProductionEcoDbEntry[]> {
    return [];
  }

  async searchElectricityProductions(
    query: SearchQuery
  ): Promise<ElectricityProductionEcoDbEntry[]> {
    const { text, limit } = query;
    const allElectricityProductions = this.ecoDb.ecoDbEntities.filter(
      (e) => e.type === "electricityProduction"
    );
    if (allElectricityProductions.length === 0) {
      console.warn(
        `No electricity productions found for query: ${JSON.stringify(query)}`
      );
      return [];
    }

    const filtered = this.fuzzySearchEntities(allElectricityProductions, text);
    return filtered
      .slice(0, limit)
      .map((e) => this.mapEntityToElectricityProductionEntry(e));
  }

  /**
   * Returns EOL (End-of-Life) type factors for waste disposal methods.
   *
   * LCA Logic:
   * - Retrieves eco-cost values from IDEMAT database for specific EOL process
   * - Applies 0.15 €/kg CO2e conversion for carbon footprint calculation
   * - Supports 4 EOL types: Incineration, Recycling, Composting, Landfill
   * - Negative values indicate environmental credits (e.g., energy recovery)
   * - Used in weighted EOL mix calculations with regional disposal shares
   */
  async getEolType(ecoDbId: string): Promise<EolEcoDbEntry | undefined> {
    const entity = this.ecoDb.ecoDbEntities.find(
      (e) => e.ecoDbId === ecoDbId && e.type === "eol"
    );

    if (!entity) return undefined;

    return this.mapEntityToEolEntry(entity);
  }

  async getRegionalEolMix(
    materialEcoDbId: string,
    regionEcoDbId: string
  ): Promise<RegionalEolMix | undefined> {
    console.log(`Getting regional EOL mix for material: ${materialEcoDbId} and region: ${regionEcoDbId}`);
    const mix = this.ecoDb.ecoDbEOLMixEntities.find(
      (m) =>
        m.materialEcoDbId === materialEcoDbId &&
        m.regionEcoDbIds.includes(regionEcoDbId)
    );

    if (!mix) return undefined;

    return {
      materialEcoDbId: mix.materialEcoDbId,
      regionEcoDbId: regionEcoDbId,
      shares: mix.eolTypes.map((eol) => ({
        eolEcoDbId: eol.ecoDbId,
        eolType: this.mapEolTypeToDomain(eol.type),
        share: eol.share,
      })),
    };
  }

  async searchEolRegions(query: SearchQuery): Promise<EolRegion[]> {
    const { text, limit } = query;
    const allEolRegions = this.ecoDb.ecoDbLocations;

    const filtered = this.fuzzySearchEntities(
      allEolRegions.map((entry) => ({
        ecoDbId: entry.ecoDbId,
        displayName: entry.displayName,
        name: entry.displayName,
        _id: entry._id,
        createdOn: entry.createdOn,
        updatedOn: entry.updatedOn,
        version: entry.version,
        eolRegionEnabled: entry.eolRegionEnabled,
      })),
      query.text
    );

    return filtered.slice(0, limit).map((e) => {
      const originalEntity = allEolRegions.find(
        (entry) => entry.ecoDbId === e.ecoDbId
      );
      return {
        ecoDbId: e.ecoDbId,
        displayName: e.displayName,
        source: {
          name: "No source information",
          version: originalEntity?.version || "unknown",
          type: "eol" as const,
          createdAt: originalEntity?.createdOn || "unknown",
          updatedAt: originalEntity?.updatedOn || "unknown",
        },
      };
    });
  }

  async searchEolTypes(query: SearchQuery): Promise<EolEcoDbEntry[]> {
    const limit = query.limit || 10;
    const allEol = this.ecoDb.ecoDbEntities.filter((e) => e.type === "eol");

    const filtered = this.fuzzySearchEntities(allEol, query.text);

    return filtered
      .slice(0, limit)
      .map((entity) => this.mapEntityToEolEntry(entity));
  }

  // --------
  // Helper methods
  // --------

  private mapEntityToProductionMethodEntry(
    entity: EcoDb["ecoDbEntities"][number]
  ): ProductionMethodEcoDbEntry {
    const { value, unit } = entity;

    // We must allow value=0, hence the undefined/null check.
    if (value === undefined || value === null || !unit)
      throw new Error(
        `No value or unit found for production method: ${
          entity.ecoDbId
        }. Entity: ${JSON.stringify(entity)}`
      );

    // Convert to MJ/kg
    let toMJ = 1;
    if (unit == "kWh.kg") {
      toMJ = 3.6;
    } else if (unit == "MJ.kg") {
      toMJ = 1;
    } else if (unit == "kWh.m3") {
      toMJ = 3.6;
    } else if (unit == "MJ.m3") {
      toMJ = 1;
    } else {
      throw new Error(`Unknown unit: ${unit}`);
    }

    const valueInMJPerKg = value * toMJ;
    return {
      type: "manufacturing" as const,
      ecoDbId: entity.ecoDbId,
      name: entity.displayName,
      MJPerKg: valueInMJPerKg,
      source: this.createDataSource(entity, "manufacturing"),
    };
  }

  /**
   * Unified method to convert raw EcoDb entities to domain objects
   */
  private mapEntityToMaterialEntry(entity: any): MaterialEcoDbEntry {
    return {
      ecoDbId: entity.ecoDbId,
      name: entity.displayName,
      type: "material" as const,
      perKg: this.calculateImpactMetrics(entity),
      source: this.createDataSource(entity, "material"),
    };
  }

  /**
   * Unified method to create DataSource objects
   */
  private createDataSource(
    entity:
      | EcoDb["ecoDbEntities"][number]
      | EcoDb["ecoDbTransportCategories"][number],
    type: DataSource["type"]
  ): DataSource {
    return {
      name: entity.sourceDisplayName || "No source information",
      version: entity.version,
      sourceLink: entity.sourceLink || undefined,
      type,
      createdAt: entity.createdOn,
      updatedAt: entity.updatedOn,
    };
  }

  /**
   * Helper method to create transport calculation function
   */
  private createTransportCalculationFunction(
    weightMethod: EcoDb["ecoDbEntities"][number],
    volumeMethod: EcoDb["ecoDbEntities"][number]
  ) {
    return (args: TransportCalculationArgs) => {
      const { payloadKg, payloadVolumeM3 } = args;
      // Density-based method selection (320 kg/m³ threshold)
      const density = payloadVolumeM3 ? payloadKg / payloadVolumeM3 : Infinity;
      const useWeightBased = density >= 320;

      const method = useWeightBased ? weightMethod : volumeMethod;
      const multiplier = useWeightBased
        ? payloadKg / 1000 // payloadTons
        : payloadVolumeM3 || 0; // payloadVolumeM3

      const impact = this.calculateImpactMetrics(method, multiplier);

      return {
        impact,
        methodUsed: useWeightBased ? ("weight-based" as const) : ("volume-based" as const),
        methodEcoDbId: method.ecoDbId,
        densityKgPerM3: density,
      };
    };
  }

  /**
   * Unified method to calculate impact metrics from entity data
   */
  private calculateImpactMetrics(
    entity: any,
    multiplier: number = 1
  ): ImpactMetrics {
    const ecoCostEur =
      ((entity.ecoCostCarbonFootprint || 0) +
        (entity.ecoCostEcoSystems || 0) +
        (entity.ecoCostHumanHealth || 0) +
        (entity.ecoCostResourceScarcity || 0)) *
      multiplier;

    const carbonFootprintKgCo2eq = entity.ecoCostCarbonFootprint
      ? (entity.ecoCostCarbonFootprint * multiplier) / 0.15
      : 0;

    return {
      carbonFootprintKgCo2eq,
      ecoCostEur,
      ecoCostBreakdown: {
        climateChange: (entity.ecoCostCarbonFootprint || 0) * multiplier,
        ecosystems: (entity.ecoCostEcoSystems || 0) * multiplier,
        humanHealth: (entity.ecoCostHumanHealth || 0) * multiplier,
        resourceScarcity: (entity.ecoCostResourceScarcity || 0) * multiplier,
      },
      esrs: {
        e1ClimateChange: (entity.ecoCostEsrsE1 || 0) * multiplier,
        e2Pollution: (entity.ecoCostEsrsE2 || 0) * multiplier,
        e3WaterMarine: (entity.ecoCostEsrsE3 || 0) * multiplier,
        e4Biodiversity: (entity.ecoCostEsrsE4 || 0) * multiplier,
        e5ResourceUse: (entity.ecoCostEsrsE5 || 0) * multiplier,
      },
    };
  }

  /**
   * Unified method to convert raw EcoDb entities to EOL domain objects
   */
  private mapEntityToEolEntry(entity: any): EolEcoDbEntry {
    // Determine EOL type from ecoDbId pattern
    let type:
      | "INCINERATION_EOL"
      | "COMPOSTING_EOL"
      | "RECYCLING_EOL"
      | "LANDFILL_EOL" = "LANDFILL_EOL";
    if (entity.ecoDbId.startsWith("F.080")) type = "INCINERATION_EOL";
    else if (entity.ecoDbId.startsWith("F.130")) {
      if (entity.displayName.toLowerCase().includes("recycling"))
        type = "RECYCLING_EOL";
      else if (entity.displayName.toLowerCase().includes("compost"))
        type = "COMPOSTING_EOL";
      else type = "LANDFILL_EOL";
    }

    return {
      ecoDbId: entity.ecoDbId,
      name: entity.displayName,
      type: "eol" as const,
      eolType: this.mapEolTypeToDomain(type),
      perKg: this.calculateImpactMetrics(entity),
      source: this.createDataSource(entity, "eol"),
    };
  }

  /**
   * Maps database EOL type format to domain format
   */
  private mapEolTypeToDomain(
    dbType:
      | "INCINERATION_EOL"
      | "COMPOSTING_EOL"
      | "RECYCLING_EOL"
      | "LANDFILL_EOL"
  ): "incineration" | "recycling" | "composting" | "landfill" {
    const mapping: Record<
      typeof dbType,
      "incineration" | "recycling" | "composting" | "landfill"
    > = {
      INCINERATION_EOL: "incineration",
      COMPOSTING_EOL: "composting",
      RECYCLING_EOL: "recycling",
      LANDFILL_EOL: "landfill",
    };
    return mapping[dbType];
  }

  private mapEntityToElectricityProductionEntry(
    entity: EcoDb["ecoDbEntities"][number]
  ): ElectricityProductionEcoDbEntry {
    return {
      ecoDbId: entity.ecoDbId,
      name: entity.displayName,
      type: "electricityProduction" as const,
      perMJ: this.calculateImpactMetrics(entity),
      source: this.createDataSource(entity, "electricityProduction"),
    };
  }

  /**
   * Generic fuzzy search with word-based fallback for better matching
   * Optimized for quantity over quality - results will be re-assessed downstream
   */
  private fuzzySearchEntities<
    T extends {
      ecoDbId: string;
      displayName: string;
      name?: string | null;
      category?: string | null;
    }
  >(
    entities: T[],
    searchText: string,
    threshold: number = DEFAULT_THRESHOLD
  ): T[] {
    if (!searchText) return entities;

    // Create searchable items with multiple fields
    const searchableItems = entities.map((e) => ({
      entity: e,
      searchText: [e.displayName, e.name || "", e.category || ""]
        .join(" ")
        .toLowerCase(),
    }));

    // Use fuzzy search with configurable threshold
    const fuzzyResults = search(searchText, searchableItems, {
      keySelector: (item) => item.searchText,
      threshold,
    });

    // Also try word-based matching for better results (more permissive)
    const wordBasedResults = entities.filter((e) => {
      const searchWords = searchText.split(/\s+/);
      const entityText = [e.displayName, e.name || "", e.category || ""]
        .join(" ")
        .toLowerCase();

      // More permissive: match any word longer than 1 character
      return searchWords.some(
        (word) => entityText.includes(word) && word.length > 1
      );
    });

    // Combine fuzzy and word-based results, removing duplicates
    return [
      ...fuzzyResults.map((item) => item.entity),
      ...wordBasedResults,
    ].filter(
      (entity, index, arr) =>
        arr.findIndex((e) => e.ecoDbId === entity.ecoDbId) === index
    );
  }

  // ------------------------
  // Factory methods for different data sources
  // ------------------------
  static async fromS3(
    s3Client: S3Client,
    bucket: string,
    key: string
  ): Promise<PicklerEcoDbProvider> {
    const dataSource = new S3EcoDbDataSource(s3Client, bucket, key);
    const ecoDb = await dataSource.load();
    return new PicklerEcoDbProvider(ecoDb);
  }

  static async fromFile(filePath: string): Promise<PicklerEcoDbProvider> {
    const dataSource = new FileEcoDbDataSource(filePath);
    const ecoDb = await dataSource.load();
    return new PicklerEcoDbProvider(ecoDb);
  }

  static fromData(ecoDb: EcoDb): PicklerEcoDbProvider {
    return new PicklerEcoDbProvider(ecoDb);
  }

  // Generic factory that accepts any data source
  static async create(
    dataSource: EcoDbDataSource
  ): Promise<PicklerEcoDbProvider> {
    const ecoDb = await dataSource.load();
    return new PicklerEcoDbProvider(ecoDb);
  }

  // Legacy method for backward compatibility
  static async createFromFile(filePath: string): Promise<PicklerEcoDbProvider> {
    return this.fromFile(filePath);
  }
}
