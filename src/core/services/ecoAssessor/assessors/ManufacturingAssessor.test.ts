import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProductLifecycle } from "@/core/domain/ProductLifecycle";
import { AttributeMapper } from "@/core/ports/AttributeMapper";
import { EcoDbProvider } from "@/core/ports/EcoDbProvider";
import { ManufacturingAssessor } from "./ManufacturingAssessor";

describe("ManufacturingAssessor", () => {
  let manufacturingAssessor: ManufacturingAssessor;
  let mockEcoDbProvider: EcoDbProvider;
  let mockAttributeMapper: AttributeMapper;

  beforeEach(() => {
    mockEcoDbProvider = {
      searchMaterials: vi.fn(),
      getMaterial: vi.fn(),
      getName: vi.fn(),
      getVersion: vi.fn(),
      getTransportCategory: vi.fn(),
      getEolType: vi.fn(),
      getRegionalEolMix: vi.fn(),
      getProductionMethod: vi.fn(),
      getHeatProduction: vi.fn(),
      getElectricityProduction: vi.fn(),
      searchProductionMethods: vi.fn(),
      searchHeats: vi.fn(),
      searchElectricityProductions: vi.fn(),
      getTransportCategoryByMode: vi.fn(),
      searchEolTypes: vi.fn(),
      searchRegionalEolMixes: vi.fn(),
      searchEolRegions: vi.fn(),
    } as EcoDbProvider;

    mockAttributeMapper = {
      map: vi.fn(),
      getModelName: vi.fn().mockReturnValue("test-model"),
    } as AttributeMapper;

    manufacturingAssessor = new ManufacturingAssessor(
      mockEcoDbProvider,
      mockAttributeMapper
    );
  });

  describe("assess", () => {
    it("should return empty impact when no components are present", async () => {
      const lifecycle: ProductLifecycle = {
        components: [],
      } as unknown as ProductLifecycle;

      const result = await manufacturingAssessor.assess(lifecycle);

      expect(result).toEqual({
        total: {
          carbonFootprintKgCo2eq: 0,
          ecoCostEur: 0,
          ecoCostBreakdown: {
            climateChange: 0,
            ecosystems: 0,
            humanHealth: 0,
            resourceScarcity: 0,
          },
        },
        items: [],
      });
    });

    it("should calculate manufacturing impact for component with processing methods", async () => {
      const mockProductionMethod = {
        ecoDbId: "PROC_injection_molding_EU",
        name: "Injection Molding EU",
        MJPerKg: 2.5,
        perMJ: {
          carbonFootprintKgCo2eq: 0.2,
          ecoCostEur: 0.05,
          ecoCostBreakdown: {
            climateChange: 0.02,
            ecosystems: 0.015,
            humanHealth: 0.01,
            resourceScarcity: 0.005,
          },
        },
        source: {
          displayName: "EcoDb Processing",
          version: "1.0",
          quality: "secondary",
        },
      };

      const mockElectricityProduction = {
        ecoDbId: "ELEC_EU_AVG",
        name: "EU Average Electricity",
        perMJ: {
          carbonFootprintKgCo2eq: 0.3,
          ecoCostEur: 0.08,
          ecoCostBreakdown: {
            climateChange: 0.03,
            ecosystems: 0.02,
            humanHealth: 0.02,
            resourceScarcity: 0.01,
          },
        },
        source: {
          displayName: "EcoDb Electricity",
          version: "1.0",
          quality: "primary",
        },
      };

      (mockEcoDbProvider.searchProductionMethods as any).mockResolvedValue([
        mockProductionMethod,
      ]);
      (mockEcoDbProvider.searchElectricityProductions as any).mockResolvedValue(
        [mockElectricityProduction]
      );
      (mockAttributeMapper.map as any)
        .mockResolvedValueOnce({
          id: "PROC_injection_molding_EU",
          rationale: "Direct match for injection molding",
          confidence: 0.9,
        })
        .mockResolvedValueOnce({
          id: "ELEC_EU_AVG",
          rationale: "EU average electricity mix",
          confidence: 0.8,
        });

      const lifecycle: ProductLifecycle = {
        components: [
          {
            id: "comp1",
            type: "product",
            name: "Plastic Component",
            materials: [
              {
                name: "plastic",
                massG: 1000,
                tags: [],
                processingMethods: [{ name: "injection_molding", tags: [] }],
              },
            ],
            processingLocation: "EU",
          },
        ],
      } as unknown as ProductLifecycle;

      const result = await manufacturingAssessor.assess(lifecycle);

      expect(result?.items).toHaveLength(1);
      expect(result?.items[0]).toMatchObject({
        componentId: "comp1",
        impact: {
          carbonFootprintKgCo2eq: 0.75, // 1kg * 2.5 MJ/kg * 0.3 kg CO2/MJ
          ecoCostEur: 0.2, // 1kg * 2.5 MJ/kg * 0.08 EUR/MJ
        },
        mappings: [
          {
            reference: {
              ecoDbId: "PROC_injection_molding_EU",
              ecoDbName: "Injection Molding EU",
              dataSource: mockProductionMethod.source,
            },
            metadata: {
              method: "llm_mapped",
              rationale: "Direct match for injection molding",
              confidence: 0.9,
              mappedBy: "test-model",
              mappedAt: expect.any(String),
            },
          },
        ],
      });
    });

    it("should handle missing EcoDb data gracefully", async () => {
      (mockEcoDbProvider.searchProductionMethods as any).mockResolvedValue([]);
      (mockEcoDbProvider.searchElectricityProductions as any).mockResolvedValue(
        []
      );

      const lifecycle: ProductLifecycle = {
        components: [
          {
            id: "comp1",
            type: "product",
            name: "Unknown Component",
            materials: [
              {
                name: "unknown",
                massG: 500,
                tags: [],
                processingMethods: [{ name: "unknown_method", tags: [] }],
              },
            ],
            processingLocation: "Unknown",
          },
        ],
      } as unknown as ProductLifecycle;

      const result = await manufacturingAssessor.assess(lifecycle);

      expect(result?.items).toHaveLength(1);
      expect(result?.items[0]).toMatchObject({
        componentId: "comp1",
        impact: {
          carbonFootprintKgCo2eq: 0,
          ecoCostEur: 0,
        },
        mappings: [],
      });
    });

    it("should sum total impact across all components", async () => {
      const mockProductionMethod = {
        ecoDbId: "PROC_extrusion_EU",
        name: "Extrusion EU",
        MJPerKg: 1.5,
        perMJ: {
          carbonFootprintKgCo2eq: 0.2,
          ecoCostEur: 0.05,
          ecoCostBreakdown: {
            climateChange: 0.02,
            ecosystems: 0.015,
            humanHealth: 0.01,
            resourceScarcity: 0.005,
          },
        },
        source: {
          displayName: "EcoDb Processing",
          version: "1.0",
          quality: "secondary",
        },
      };

      const mockElectricityProduction = {
        ecoDbId: "ELEC_EU_AVG",
        name: "EU Average Electricity",
        perMJ: {
          carbonFootprintKgCo2eq: 0.3,
          ecoCostEur: 0.08,
          ecoCostBreakdown: {
            climateChange: 0.03,
            ecosystems: 0.02,
            humanHealth: 0.02,
            resourceScarcity: 0.01,
          },
        },
        source: {
          displayName: "EcoDb Electricity",
          version: "1.0",
          quality: "primary",
        },
      };

      (mockEcoDbProvider.searchProductionMethods as any).mockResolvedValue([
        mockProductionMethod,
      ]);
      (mockEcoDbProvider.searchElectricityProductions as any).mockResolvedValue(
        [mockElectricityProduction]
      );
      (mockAttributeMapper.map as any)
        .mockResolvedValueOnce({
          id: "PROC_extrusion_EU",
          rationale: "Direct match for extrusion",
          confidence: 0.9,
        })
        .mockResolvedValueOnce({
          id: "ELEC_EU_AVG",
          rationale: "EU average electricity mix",
          confidence: 0.8,
        })
        .mockResolvedValueOnce({
          id: "PROC_extrusion_EU",
          rationale: "Direct match for extrusion",
          confidence: 0.9,
        })
        .mockResolvedValueOnce({
          id: "ELEC_EU_AVG",
          rationale: "EU average electricity mix",
          confidence: 0.8,
        });

      const lifecycle: ProductLifecycle = {
        components: [
          {
            id: "comp1",
            type: "product",
            name: "Component A",
            materials: [
              {
                name: "plastic",
                massG: 1000,
                tags: [],
                processingMethods: [{ name: "extrusion", tags: [] }],
              },
            ],
            processingLocation: "EU",
          },
          {
            id: "comp2",
            type: "product",
            name: "Component B",
            materials: [
              {
                name: "metal",
                massG: 2000,
                tags: [],
                processingMethods: [{ name: "extrusion", tags: [] }],
              },
            ],
            processingLocation: "EU",
          },
        ],
      } as unknown as ProductLifecycle;

      const result = await manufacturingAssessor.assess(lifecycle);

      expect(result?.total?.carbonFootprintKgCo2eq).toBeCloseTo(1.35, 2);
      expect(result?.total?.ecoCostEur).toBeCloseTo(0.36, 2);
    });
  });
});
