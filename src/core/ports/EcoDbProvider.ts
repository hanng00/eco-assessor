/**
 * Provider for eco database lookups
 * Abstracts the underlying database (IDEMAT, ReCiPe, etc.)
 */

/**
 * EXTEND 
 * 
"type": "material" <-- material

"type": "electricityProduction" <-- manufacturing
"type": "heat" <-- manufacturing
"type": "production" <-- manufacturing

"type": "transport" <-- transport

"type": "eol" <-- end of life



https://chatgpt.com/c/68f0c767-10b0-832c-9a5b-fada7b819bda
 *  */

import {
  ElectricityProductionEcoDbEntry,
  EolEcoDbEntry,
  EolRegion,
  HeatProductionEcoDbEntry,
  MaterialEcoDbEntry,
  ProductionMethodEcoDbEntry,
  RegionalEolMix,
  TransportEcoDbEntry,
} from "../domain/EcoDbEntry";
import { TransportMode } from "../domain/ProductLifecycle";

export interface SearchQuery {
  text: string;
  limit?: number;
}

export interface EcoDbProvider {
  // Metadata
  getName(): string;
  getVersion(): Promise<string>;

  // <-- EcoDB Entities Lookups -->
  // Material
  getMaterial(ecoDbId: string): Promise<MaterialEcoDbEntry | undefined>;
  searchMaterials(query: SearchQuery): Promise<MaterialEcoDbEntry[]>;

  // Manufacturing
  getProductionMethod(
    ecoDbId: string
  ): Promise<ProductionMethodEcoDbEntry | undefined>;
  searchProductionMethods(
    query: SearchQuery
  ): Promise<ProductionMethodEcoDbEntry[]>;

  getHeatProduction(
    ecoDbId: string
  ): Promise<HeatProductionEcoDbEntry | undefined>;
  getElectricityProduction(
    ecoDbId: string
  ): Promise<ElectricityProductionEcoDbEntry | undefined>;
  searchElectricityProductions(
    query: SearchQuery
  ): Promise<ElectricityProductionEcoDbEntry[]>;

  // Transport
  getTransportCategory(
    ecoDbId: string
  ): Promise<TransportEcoDbEntry | undefined>;
  getTransportCategoryByMode(
    mode: TransportMode
  ): Promise<TransportEcoDbEntry | undefined>;

  // End of Life
  getEolType(ecoDbId: string): Promise<EolEcoDbEntry | undefined>;
  searchEolTypes(query: SearchQuery): Promise<EolEcoDbEntry[]>;
  searchEolRegions(query: SearchQuery): Promise<EolRegion[]>;
  getRegionalEolMix(
    materialEcoDbId: string,
    regionRef: string // Exact region ID, e.g. 'L.00006'
  ): Promise<RegionalEolMix | undefined>;
}
