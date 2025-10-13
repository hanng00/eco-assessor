export interface EcoScore {
  components: any;
  production: Production;
  transport: Transport;
  eol: Eol;
  ecoCostPerKgTotal: number;
  ecoCostResourceScarcityPerKgTotal: number;
  ecoCostCarbonFootprintPerKgTotal: number;
  ecoCostEcoSystemsPerKgTotal: number;
  ecoCostHumanHealthPerKgTotal: number;
  ecoCostEsrsE1PerKgTotal: number;
  ecoCostEsrsE2PerKgTotal: number;
  ecoCostEsrsE3PerKgTotal: number;
  ecoCostEsrsE4PerKgTotal: number;
  ecoCostEsrsE5PerKgTotal: number;
  ecoCostPerItemTotal: number;
  ecoCostResourceScarcityPerItemTotal: number;
  ecoCostCarbonFootprintPerItemTotal: number;
  ecoCostEcoSystemsPerItemTotal: number;
  ecoCostHumanHealthPerItemTotal: number;
  carbonFootprintPerItemTotal: number;
  carbonFootprintPerKgTotal: number;
  ecoCostEsrsE1PerItemTotal: number;
  ecoCostEsrsE2PerItemTotal: number;
  ecoCostEsrsE3PerItemTotal: number;
  ecoCostEsrsE4PerItemTotal: number;
  ecoCostEsrsE5PerItemTotal: number;
  ecoScorePerKg: number;
}

export interface Production {
  items: Item[];
  ecoCostPerKg: number;
  ecoCostResourceScarcityPerKg: number;
  ecoCostCarbonFootprintPerKg: number;
  ecoCostEcoSystemsPerKg: number;
  ecoCostHumanHealthPerKg: number;
  carbonFootprintPerKg: number;
  ecoCostEsrsE1PerKg: number;
  ecoCostEsrsE2PerKg: number;
  ecoCostEsrsE3PerKg: number;
  ecoCostEsrsE4PerKg: number;
  ecoCostEsrsE5PerKg: number;
  ecoCostPerItem: number;
  ecoCostResourceScarcityPerItem: number;
  ecoCostCarbonFootprintPerItem: number;
  ecoCostEcoSystemsPerItem: number;
  ecoCostHumanHealthPerItem: number;
  carbonFootprintPerItem: number;
  ecoCostEsrsE1PerItem: number;
  ecoCostEsrsE2PerItem: number;
  ecoCostEsrsE3PerItem: number;
  ecoCostEsrsE4PerItem: number;
  ecoCostEsrsE5PerItem: number;
}

export interface Item {
  componentId: string;
  ecoCostPerKg: number;
  ecoCostResourceScarcityPerKg: number;
  ecoCostCarbonFootprintPerKg: number;
  ecoCostEcoSystemsPerKg: number;
  ecoCostHumanHealthPerKg: number;
  carbonFootprintPerKg: number;
  ecoCostEsrsE1PerKg: number;
  ecoCostEsrsE2PerKg: number;
  ecoCostEsrsE3PerKg: number;
  ecoCostEsrsE4PerKg: number;
  ecoCostEsrsE5PerKg: number;
  ecoCostPerItem: number;
  ecoCostResourceScarcityPerItem: number;
  ecoCostCarbonFootprintPerItem: number;
  ecoCostEcoSystemsPerItem: number;
  ecoCostHumanHealthPerItem: number;
  carbonFootprintPerItem: number;
  ecoCostEsrsE1PerItem: number;
  ecoCostEsrsE2PerItem: number;
  ecoCostEsrsE3PerItem: number;
  ecoCostEsrsE4PerItem: number;
  ecoCostEsrsE5PerItem: number;
}

export interface Transport {
  materials: Material[];
  production: Production2[];
  ecoCostPerKg: number;
  ecoCostResourceScarcityPerKg: number;
  ecoCostCarbonFootprintPerKg: number;
  ecoCostEcoSystemsPerKg: number;
  ecoCostHumanHealthPerKg: number;
  carbonFootprintPerKg: number;
  ecoCostEsrsE1PerKg: number;
  ecoCostEsrsE2PerKg: number;
  ecoCostEsrsE3PerKg: number;
  ecoCostEsrsE4PerKg: number;
  ecoCostEsrsE5PerKg: number;
  ecoCostPerItem: number;
  ecoCostResourceScarcityPerItem: number;
  ecoCostCarbonFootprintPerItem: number;
  ecoCostEcoSystemsPerItem: number;
  ecoCostHumanHealthPerItem: number;
  carbonFootprintPerItem: number;
  ecoCostEsrsE1PerItem: number;
  ecoCostEsrsE2PerItem: number;
  ecoCostEsrsE3PerItem: number;
  ecoCostEsrsE4PerItem: number;
  ecoCostEsrsE5PerItem: number;
}

export interface Material {
  categoryItemId: string;
  ecoCostPerItem: number;
  ecoCostResourceScarcityPerItem: number;
  ecoCostCarbonFootprintPerItem: number;
  ecoCostEcoSystemsPerItem: number;
  ecoCostHumanHealthPerItem: number;
  carbonFootprintPerItem: number;
  ecoCostEsrsE1PerItem: number;
  ecoCostEsrsE2PerItem: number;
  ecoCostEsrsE3PerItem: number;
  ecoCostEsrsE4PerItem: number;
  ecoCostEsrsE5PerItem: number;
  ecoCostPerKg: number;
  ecoCostResourceScarcityPerKg: number;
  ecoCostCarbonFootprintPerKg: number;
  ecoCostEcoSystemsPerKg: number;
  ecoCostHumanHealthPerKg: number;
  carbonFootprintPerKg: number;
  ecoCostEsrsE1PerKg: number;
  ecoCostEsrsE2PerKg: number;
  ecoCostEsrsE3PerKg: number;
  ecoCostEsrsE4PerKg: number;
  ecoCostEsrsE5PerKg: number;
}

export interface Production2 {
  categoryItemId: string;
  ecoCostPerItem: number;
  ecoCostResourceScarcityPerItem: number;
  ecoCostCarbonFootprintPerItem: number;
  ecoCostEcoSystemsPerItem: number;
  ecoCostHumanHealthPerItem: number;
  carbonFootprintPerItem: number;
  ecoCostEsrsE1PerItem: number;
  ecoCostEsrsE2PerItem: number;
  ecoCostEsrsE3PerItem: number;
  ecoCostEsrsE4PerItem: number;
  ecoCostEsrsE5PerItem: number;
  ecoCostPerKg: number;
  ecoCostResourceScarcityPerKg: number;
  ecoCostCarbonFootprintPerKg: number;
  ecoCostEcoSystemsPerKg: number;
  ecoCostHumanHealthPerKg: number;
  carbonFootprintPerKg: number;
  ecoCostEsrsE1PerKg: number;
  ecoCostEsrsE2PerKg: number;
  ecoCostEsrsE3PerKg: number;
  ecoCostEsrsE4PerKg: number;
  ecoCostEsrsE5PerKg: number;
}

export interface Eol {
  items: Item2[];
  ecoCostPerKg: number;
  ecoCostResourceScarcityPerKg: number;
  ecoCostCarbonFootprintPerKg: number;
  ecoCostEcoSystemsPerKg: number;
  ecoCostHumanHealthPerKg: number;
  carbonFootprintPerKg: number;
  ecoCostEsrsE1PerKg: number;
  ecoCostEsrsE2PerKg: number;
  ecoCostEsrsE3PerKg: number;
  ecoCostEsrsE4PerKg: number;
  ecoCostEsrsE5PerKg: number;
  ecoCostPerItem: number;
  ecoCostResourceScarcityPerItem: number;
  ecoCostCarbonFootprintPerItem: number;
  ecoCostEcoSystemsPerItem: number;
  ecoCostHumanHealthPerItem: number;
  carbonFootprintPerItem: number;
  ecoCostEsrsE1PerItem: number;
  ecoCostEsrsE2PerItem: number;
  ecoCostEsrsE3PerItem: number;
  ecoCostEsrsE4PerItem: number;
  ecoCostEsrsE5PerItem: number;
}

export interface Item2 {
  eolItemId: string;
  ecoCostPerKg: number;
  ecoCostResourceScarcityPerKg: number;
  ecoCostCarbonFootprintPerKg: number;
  ecoCostEcoSystemsPerKg: number;
  ecoCostHumanHealthPerKg: number;
  carbonFootprintPerKg: number;
  ecoCostEsrsE1PerKg: number;
  ecoCostEsrsE2PerKg: number;
  ecoCostEsrsE3PerKg: number;
  ecoCostEsrsE4PerKg: number;
  ecoCostEsrsE5PerKg: number;
  ecoCostPerItem: number;
  ecoCostResourceScarcityPerItem: number;
  ecoCostCarbonFootprintPerItem: number;
  ecoCostEcoSystemsPerItem: number;
  ecoCostHumanHealthPerItem: number;
  carbonFootprintPerItem: number;
  ecoCostEsrsE1PerItem: number;
  ecoCostEsrsE2PerItem: number;
  ecoCostEsrsE3PerItem: number;
  ecoCostEsrsE4PerItem: number;
  ecoCostEsrsE5PerItem: number;
}
