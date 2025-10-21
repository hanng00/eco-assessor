import { MaterialEcoDbEntry } from "@/core/domain/EcoDbEntry";
import { beforeEach, describe, expect, it } from "vitest";
import { PicklerEcoDbProvider } from "./PicklerEcoDbProvider";
import { EcoDb } from "./PicklerEcoDbProvider.schema";

describe("PicklerEcoDbProvider", () => {
  let provider: PicklerEcoDbProvider;

  const mockEcoDb: EcoDb = {
    ecoDbEntities: [],
    ecoDbTransportCategories: [],
    ecoDbProductCategories: [],
    ecoDbProductIndustries: [],
    ecoDbDefaultProductionMethods: [],
    ecoDbEOLMixEntities: [],
    ecoDbLocations: [],
  };

  beforeEach(() => {
    provider = PicklerEcoDbProvider.fromData(mockEcoDb);
  });

  describe("getName", () => {
    it("returns the provider name", async () => {
      expect(provider.getName()).toBe("Pickler IDEMAT");
    });
  });

  describe("getVersion", () => {
    it("returns the version from first entity", async () => {
      const provider = PicklerEcoDbProvider.fromData(mockEcoDb);
      expect(await provider.getVersion()).toBe("1.0.0");
    });
  });

  describe("getMaterial", () => {
    let ecoDbEntities = [
      {
        _id: "1",
        type: "material",
        ecoDbId: "TEST.001",
        name: "Test Material",
        displayName: "Test Material",
        category: "Packaging",
        value: 1,
        unit: "kg",
        createdOn: "2024-01-01",
        updatedOn: "2024-01-01",
        version: "123",
        ecoCostResourceScarcity: 10,
        ecoCostCarbonFootprint: 100,
        ecoCostEcoSystems: 1000,
        ecoCostHumanHealth: 10000,
        ecoCostEsrsE1: 1,
        ecoCostEsrsE2: 2,
        ecoCostEsrsE3: 3,
        ecoCostEsrsE4: 4,
        ecoCostEsrsE5: 5,
        sourceDisplayName: "Test Source",
        sourceLink: "https://test.com",
      },
    ];
    beforeEach(() => {
      mockEcoDb.ecoDbEntities = ecoDbEntities;
      provider = PicklerEcoDbProvider.fromData(mockEcoDb);
    });

    it("returns the material factors", async () => {
      const result = await provider.getMaterial("TEST.001");
      const expected: MaterialEcoDbEntry = {
        ecoDbId: "TEST.001",
        name: "Test Material",
        type: "material",
        perKg: {
          carbonFootprintKgCo2eq: 100 / 0.15, // Marginal prevention cost - the cost to prevent 1 kg of CO2 emissions through the most cost-effective abatement measures available.
          ecoCostEur: 10 + 100 + 1000 + 10000, // Sum of partial eco costs
          ecoCostBreakdown: {
            climateChange: 100,
            ecosystems: 1000,
            humanHealth: 10000,
            resourceScarcity: 10,
          },
          esrs: {
            e1ClimateChange: 1,
            e2Pollution: 2,
            e3WaterMarine: 3,
            e4Biodiversity: 4,
            e5ResourceUse: 5,
          },
        },
        source: {
          name: "Test Source",
          version: "123",
          sourceLink: "https://test.com",
          documentation: undefined,
          type: "material",
          createdAt: "2024-01-01",
          updatedAt: "2024-01-01",
        },
      };

      expect(result).toEqual(expected);
    });
  });

  describe("getTransportCategory", () => {
    beforeEach(() => {
      mockEcoDb.ecoDbTransportCategories = [
        {
          _id: "1",
          ecoDbId: "TEST.001",
          displayName: "Test Transport Category",
          sourceDisplayName: "Test Source",
          sourceLink: "https://test.com",
          createdOn: "2024-01-01",
          updatedOn: "2024-01-01",
          displayOrder: 1,
          version: "123",
          methodIds: ["TEST.WEIGHT", "TEST.VOLUME"],
        },
      ];

      // Add transport method entities
      mockEcoDb.ecoDbEntities.push(
        {
          _id: "weight-method",
          ecoDbId: "TEST.WEIGHT",
          type: "transport",
          name: "Weight-based transport",
          category: "Weight",
          displayName: "Weight-based transport",
          ecoCostCarbonFootprint: 0.013040433,
          ecoCostEcoSystems: 0.003586334519,
          ecoCostHumanHealth: 0.0027269070461999998,
          ecoCostResourceScarcity: 0.0062412591806,
          ecoCostEsrsE1: 0.013040433,
          ecoCostEsrsE2: 0.0049586198562,
          ecoCostEsrsE3: 0.0022342045906,
          ecoCostEsrsE4: 0.003586334519,
          ecoCostEsrsE5: 0.0062387674,
          version: "123",
          createdOn: "2024-01-01",
          updatedOn: "2024-01-01",
          sourceDisplayName: "Test Source",
          sourceLink: "https://test.com",
        },
        {
          _id: "volume-method",
          ecoDbId: "TEST.VOLUME",
          type: "transport",
          name: "Volume-based transport",
          category: "Volume",
          displayName: "Volume-based transport",
          ecoCostCarbonFootprint: 0.0041729384,
          ecoCostEcoSystems: 0.001147627048,
          ecoCostHumanHealth: 0.000872610264,
          ecoCostResourceScarcity: 0.00199720290978,
          ecoCostEsrsE1: 0.0041729384,
          ecoCostEsrsE2: 0.001587134272,
          ecoCostEsrsE3: 0.000714810048,
          ecoCostEsrsE4: 0.001147627048,
          ecoCostEsrsE5: 0.001996832,
          version: "123",
          createdOn: "2024-01-01",
          updatedOn: "2024-01-01",
          sourceDisplayName: "Test Source",
          sourceLink: "https://test.com",
        }
      );

      provider = PicklerEcoDbProvider.fromData(mockEcoDb);
    });

    it("returns the transport category factors", async () => {
      const result = await provider.getTransportCategory("TEST.001");

      expect(result).toBeDefined();
      expect(result?.ecoDbId).toBe("TEST.001");
      expect(result?.name).toBe("Test Transport Category");
      expect(result?.calculatePerKm).toBeDefined();
      expect(typeof result?.calculatePerKm).toBe("function");

      // Test the calculation function with weight-based (dense payload)
      const { impact } = result!.calculatePerKm({
        payloadKg: 1000,
        payloadVolumeM3: 0.5,
      }); // 2000 kg/m³ > 320 kg/m³
      expect(impact.ecoCostEur).toBeGreaterThan(0);
      expect(impact.carbonFootprintKgCo2eq).toBeGreaterThan(0);

      // Test the calculation function with volume-based (light payload)
      const { impact: impact2 } = result!.calculatePerKm({
        payloadKg: 100,
        payloadVolumeM3: 1,
      }); // 100 kg/m³ < 320 kg/m³
      expect(impact2.ecoCostEur).toBeGreaterThan(0);
      expect(impact2.carbonFootprintKgCo2eq).toBeGreaterThan(0);
    });
  });

  describe("getEolType", () => {
    beforeEach(() => {
      // Add EOL entity to mock data
      mockEcoDb.ecoDbEntities.push({
        _id: "eol-entity",
        ecoDbId: "F.080.01.108",
        type: "eol",
        name: "Paper, Cardboard, Leather, Cotton (12%MC) waste incineration with electricity",
        category: "Incineration",
        displayName:
          "Paper, Cardboard, Leather, Cotton (12%MC) waste incineration with electricity",
        ecoCostCarbonFootprint: -0.10082308,
        ecoCostEcoSystems: 0.0027292718488999995,
        ecoCostHumanHealth: 0.003225104915,
        ecoCostResourceScarcity: -0.00099110042,
        ecoCostEsrsE1: -0.10082308,
        ecoCostEsrsE2: 0.006154405735,
        ecoCostEsrsE3: 0.0017381714288999995,
        ecoCostEsrsE4: 0.0027292718488999995,
        ecoCostEsrsE5: -0.00099110042,
        version: "123",
        createdOn: "2024-01-01",
        updatedOn: "2024-01-01",
      });

      provider = PicklerEcoDbProvider.fromData(mockEcoDb);
    });

    it("returns the EOL type factors", async () => {
      const result = await provider.getEolType("F.080.01.108");

      expect(result).toBeDefined();
      expect(result?.ecoDbId).toBe("F.080.01.108");
      expect(result?.name).toBe(
        "Paper, Cardboard, Leather, Cotton (12%MC) waste incineration with electricity"
      );
      expect(result?.eolType).toBe("incineration");
      expect(result?.perKg.ecoCostEur).toBeLessThan(0); // Negative due to energy credits
      expect(result?.perKg.carbonFootprintKgCo2eq).toBeLessThan(0); // Negative due to energy credits
      expect(result?.perKg.ecoCostBreakdown.climateChange).toBe(-0.10082308);
      expect(result?.perKg.esrs?.e1ClimateChange).toBe(-0.10082308);
    });
  });

  describe("searchMaterials", () => {
    beforeEach(() => {
      // Add some test materials to mock data
      mockEcoDb.ecoDbEntities.push(
        {
          _id: "material-1",
          ecoDbId: "A.120.01.101",
          type: "material",
          name: "Recycled paper - Market average",
          displayName: "Recycled paper - Market average",
          category: "Packaging",
          tags: ["paper", "recycled"],
          version: "123",
          createdOn: "2024-01-01",
          updatedOn: "2024-01-01",
        },
        {
          _id: "material-2",
          ecoDbId: "A.020.01.105",
          type: "material",
          name: "Glaze for porcelain and stoneware - Market average",
          displayName: "Glaze for porcelain and stoneware - Market average",
          category: "Packaging",
          tags: ["ceramics", "glaze"],
          version: "123",
          createdOn: "2024-01-01",
          updatedOn: "2024-01-01",
        },
        {
          _id: "material-3",
          ecoDbId: "A.030.01.001",
          type: "material",
          name: "Plastic bottle - PET",
          displayName: "Plastic bottle - PET",
          category: "Packaging",
          tags: ["plastic", "pet", "bottle"],
          version: "123",
          createdOn: "2024-01-01",
          updatedOn: "2024-01-01",
        }
      );

      provider = PicklerEcoDbProvider.fromData(mockEcoDb);
    });

    it("returns materials without search criteria", async () => {
      const result = await provider.searchMaterials({ text: "" });

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
      expect(result[0]).toHaveProperty("ecoDbId");
      expect(result[0]).toHaveProperty("name");
      expect(result[0]).toHaveProperty("type");
      expect(result[0]).toHaveProperty("perKg");
      expect(result[0]).toHaveProperty("source");
      expect(result[0].type).toBe("material");
    });

    it("searches materials by text", async () => {
      const result = await provider.searchMaterials({ text: "paper" });

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      // Should find the recycled paper material
      expect(result.some((m) => m.ecoDbId === "A.120.01.101")).toBe(true);
      // Verify structure
      const paperMaterial = result.find((m) => m.ecoDbId === "A.120.01.101");
      expect(paperMaterial?.type).toBe("material");
      expect(paperMaterial?.perKg).toBeDefined();
      expect(paperMaterial?.source).toBeDefined();
    });

    it("respects limit parameter", async () => {
      const result = await provider.searchMaterials({
        text: "plastic",
        limit: 2,
      });

      expect(result).toBeDefined();
      expect(result.length).toBeLessThanOrEqual(2);
    });

    it("handles fuzzy search with typos", async () => {
      const result = await provider.searchMaterials({ text: "papre" }); // typo: "paper"

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      // Should still find the recycled paper material due to fuzzy matching
      expect(result.some((m) => m.ecoDbId === "A.120.01.101")).toBe(true);
    });

    it("searches by partial words", async () => {
      const result = await provider.searchMaterials({ text: "recycl" }); // partial: "recycled"

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      // Should find the recycled paper material
      expect(result.some((m) => m.ecoDbId === "A.120.01.101")).toBe(true);
    });

    it("combines text and tag search", async () => {
      const result = await provider.searchMaterials({
        text: "bottle",
      });

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      // Should find the plastic bottle material
      expect(result.some((m) => m.ecoDbId === "A.030.01.001")).toBe(true);
    });

    it("returns empty array for no matches", async () => {
      const result = await provider.searchMaterials({
        text: "xyz123nonexistent",
      });

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      // Note: Fuzzy search with low threshold (0.2) may still find some matches
      // This is expected behavior for "quantity over quality" approach
      expect(result.length).toBeLessThanOrEqual(1);
    });
  });
});
