import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProductLifecycle } from "@/core/domain/ProductLifecycle";
import { AttributeMapper } from "@/core/ports/AttributeMapper";
import { EcoDbProvider } from "@/core/ports/EcoDbProvider";
import { MaterialAssessor } from "./MaterialAssessor";

describe("MaterialAssessor", () => {
  let materialAssessor: MaterialAssessor;
  let mockEcoDbProvider: EcoDbProvider;
  let mockAttributeMapper: AttributeMapper;

  beforeEach(() => {
    mockEcoDbProvider = {
      searchMaterials: vi.fn(),
      getMaterial: vi.fn(),
      getProductionMethod: vi.fn(),
      getHeatProduction: vi.fn(),
      getElectricityProduction: vi.fn(),
      getName: vi.fn(),
      getVersion: vi.fn(),
      getTransportCategory: vi.fn(),
      getTransportCategoryByMode: vi.fn(),
      getEolType: vi.fn(),
      getRegionalEolMix: vi.fn(),
      searchProductionMethods: vi.fn(),
      searchHeats: vi.fn(),
      searchElectricityProductions: vi.fn(),
      searchTransportCategories: vi.fn(),
      searchEolTypes: vi.fn(),
      searchRegionalEolMixes: vi.fn(),
      searchEolRegions: vi.fn(),
    } as EcoDbProvider;

    mockAttributeMapper = {
      getModelName: vi.fn(),
      map: vi.fn(),
    } as AttributeMapper;

    materialAssessor = new MaterialAssessor(
      mockAttributeMapper,
      mockEcoDbProvider
    );
  });

  describe("assess", () => {
    describe("when no components are present", () => {
      it("should return null", async () => {
        const lifecycle: ProductLifecycle = {
          components: [],
        } as unknown as ProductLifecycle;

        const result = await materialAssessor.assess(lifecycle);

        expect(result).toEqual(null);
      });
    });
  });
});
