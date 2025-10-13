import crypto from "crypto";
import { PicklerService, type PicklerPaths } from "../clients/PicklerClient";
import { IEcoScoreRepository } from "../repositories/eco-score-repository";
import { EcoScore } from "../types/eco-score";
import { MasterProduct, Variant } from "../types/pim";
import { IAttributeMappingService } from "./attribute-mapper";

// Returning only EcoScore keeps contracts minimal for now

const RELEVANT_PRODUCT_FIELDS = ["id", "description", "name", "category"];

const RELEVANT_VARIANT_FIELDS = [
  "sku",
  "name",
  "size",
  "colour",
  "grammage",
  "dimensions_outer",
  "dimensions_inner",
  "primary_material",
  "materials",
  "liner_material",
  "lid_material",
  "ink_material",
  "cradle_to_cradle",
  "home_compostable",
  "industry_compostable",
  "food_grade_dry_food",
  "food_grade_oily_food",
  "food_grade_wet_food",
  "food_certification",
];

type CreateProductsParams =
  PicklerPaths["/products"]["post"]["requestBody"]["content"]["application/json"]["products"][0];

export class EcoScoreProcessor {
  constructor(
    private readonly ecoScoreRepository: IEcoScoreRepository,
    private readonly picklerService: PicklerService = new PicklerService(),
    private readonly attributeMapper: IAttributeMappingService
  ) {}

  async process(
    product: MasterProduct,
    variant: Variant
  ): Promise<EcoScore | null> {
    // Check minimum required fields before processing
    const mrfValidation = this.validateMinimumRequiredFields(product, variant);
    if (!mrfValidation.isValid) {
      console.warn(`Product ${product.id} variant ${variant.sku} missing required fields:`, mrfValidation.missingFields);
      return null;
    }

    const cacheKey = this.computeCacheKey(product, variant);
    const isCached = await this.ecoScoreRepository.getCache<boolean>(cacheKey);
    if (isCached) {
      return null;
    }

    try {
      // 1) Fetch the available IDEMAT values
      const idematList = await this.picklerService.getIdematList();

      // 2) Identify best matches against provided references via generic mapper
      const { key: materialReferenceName } = await this.attributeMapper.map(
        { product, variant },
        idematList.productionMethods.map((m: any) => ({ [m.name]: m }))
      );
      const { key: productionReferenceName } = await this.attributeMapper.map(
        { product, variant },
        idematList.productionMethods.map((m: any) => ({ [m.name]: m }))
      );
      const { key: transportCategoryId } = await this.attributeMapper.map(
        { product, variant },
        idematList.transportMethods.map((t: any) => ({ [t.categoryId]: t }))
      );
      const locationReferenceName = "Europe";
      const mappedAttributes = {
        materialReferenceName,
        productionReferenceName,
        locationReferenceName,
        transportCategoryId,
      };
      console.log("Mapped attributes:", mappedAttributes);

      // 3) Create the Pickler product
      const picklerProduct = this.createPicklerProduct(
        product,
        variant,
        mappedAttributes
      );
      const picklerResult = await this.picklerService.createProducts([
        picklerProduct,
      ]);

      if (!picklerResult?.items?.[0]) {
        throw new Error("Failed to create Pickler product");
      }

      const createdProduct = picklerResult.items[0];
      console.log("Created Pickler product:", createdProduct._id);

      // 4) Store the Pickler data in our DB
      const ecoScore: EcoScore | undefined = createdProduct.ecoScore as any;
      if (ecoScore) {
        await this.ecoScoreRepository.setEcoScore(
          `${product.id}#${variant.sku}`,
          ecoScore
        );
      }

      // 5) Delete the product in Pickler (we have a max limit of products in their service to minimize costs)
      await this.picklerService.deleteProducts([createdProduct._id]);
      console.log("Deleted Pickler product:", createdProduct._id);

      // Mark as cached to prevent reprocessing
      await this.ecoScoreRepository.setCache(cacheKey, true);

      return ecoScore ?? null;
    } catch (error) {
      console.error("Error processing eco score:", error);
      throw error;
    }
  }

  // Mapping now delegated to IIdematMapperService

  /**
   * Creates a Pickler product from mapped attributes
   */
  private createPicklerProduct(
    product: MasterProduct,
    variant: Variant,
    mappedAttributes: {
      materialReferenceName: string;
      productionReferenceName: string;
      locationReferenceName: string;
      transportCategoryId: string;
    }
  ): CreateProductsParams {
    return {
      name: this.truncateString(
        `${this.getMultilingualValue(
          product.name
        )} - ${this.getMultilingualValue(variant.name)}`,
        100
      ),
      status: "draft",
      category: {
        referenceName:
          this.getMultilingualValue(product.category.name) || "Uncategorized",
      },
      internal: {
        productId: `${product.id}-${variant.sku}`,
        supplierArticleId: variant.sku,
      },
      components: [
        {
          type: "base",
          componentName: this.getMultilingualValue(variant.name),
          baseUnitQuantity: 1,
          materials: [
            {
              referenceName: mappedAttributes.materialReferenceName,
              weight: this.estimateWeight(variant),
              location: {
                referenceName: mappedAttributes.locationReferenceName,
              },
              production: {
                referenceName: mappedAttributes.productionReferenceName,
              },
            },
          ],
          location: {
            referenceName: mappedAttributes.locationReferenceName,
            electricityMix: [
              {
                ecoDbId: "national",
                share: 1,
              },
            ],
            heatMix: [
              {
                ecoDbId: "B.050.01.101",
                share: 1,
              },
            ],
          },
        },
      ],
      transport: {
        isManual: false,
        production: [
          {
            location: {
              from: { referenceName: mappedAttributes.locationReferenceName },
              to: { referenceName: mappedAttributes.locationReferenceName },
            },
            categoryId: mappedAttributes.transportCategoryId,
            distance: 0, // Local production
          },
        ],
      },
      eol: {
        scenarioMix: [
          {
            type: "RECYCLING_EOL",
            share: 0.6,
          },
          {
            type: "INCINERATION_EOL",
            share: 0.4,
          },
        ],
        regions: [
          {
            referenceName: mappedAttributes.locationReferenceName,
            share: 1,
          },
        ],
      },
    };
  }

  /**
   * Estimates product weight based on variant dimensions
   */
  private estimateWeight(variant: Variant): number {
    // Simple weight estimation based on dimensions
    const dimensions = variant.dimensions_outer || variant.dimensions_inner;
    if (dimensions) {
      // Assume density of 1 g/cm³ for estimation
      const volume =
        dimensions.width_mm * dimensions.height_mm * dimensions.length_mm;
      return Math.max(volume / 1000000, 1); // Convert mm³ to kg, minimum 1kg
    }
    return 1; // Default 1kg if no dimensions
  }

  /**
   * Extracts string value from Multilingual type
   */
  private getMultilingualValue(multilingual: any): string {
    if (typeof multilingual === "string") {
      return multilingual;
    }
    if (Array.isArray(multilingual) && multilingual.length > 0) {
      return multilingual[0].value || "";
    }
    return "";
  }

  /**
   * Truncates a string to the specified maximum length
   */
  private truncateString(str: string, maxLength: number): string {
    if (str.length <= maxLength) {
      return str;
    }
    return str.substring(0, maxLength);
  }

  /**
   * Validates that the product and variant have minimum required fields for eco score processing
   */
  private validateMinimumRequiredFields(
    product: MasterProduct,
    variant: Variant
  ): { isValid: boolean; missingFields: string[] } {
    const missingFields: string[] = [];

    // MasterProduct required fields
    if (!product.id) missingFields.push("product.id");
    if (!product.name || this.getMultilingualValue(product.name).length === 0) {
      missingFields.push("product.name");
    }
    if (!product.category?.name || this.getMultilingualValue(product.category.name).length === 0) {
      missingFields.push("product.category.name");
    }

    // Variant required fields
    if (!variant.sku) missingFields.push("variant.sku");
    if (!variant.name || this.getMultilingualValue(variant.name).length === 0) {
      missingFields.push("variant.name");
    }

    // Material fields for attribute mapping (at least one material source required)
    const hasPrimaryMaterial = variant.primary_material?.material;
    const hasMaterials = variant.materials && variant.materials.length > 0;
    const hasLinerMaterial = variant.liner_material && variant.liner_material.length > 0;
    const hasLidMaterial = variant.lid_material && variant.lid_material.length > 0;
    const hasInkMaterial = variant.ink_material && variant.ink_material.length > 0;

    if (!hasPrimaryMaterial && !hasMaterials && !hasLinerMaterial && !hasLidMaterial && !hasInkMaterial) {
      missingFields.push("variant.material (any of: primary_material, materials, liner_material, lid_material, ink_material)");
    }

    // Dimensions for weight estimation (at least one dimension source required)
    const hasOuterDimensions = variant.dimensions_outer && 
      variant.dimensions_outer.width_mm && 
      variant.dimensions_outer.height_mm && 
      variant.dimensions_outer.length_mm;
    const hasInnerDimensions = variant.dimensions_inner && 
      variant.dimensions_inner.width_mm && 
      variant.dimensions_inner.height_mm && 
      variant.dimensions_inner.length_mm;

    if (!hasOuterDimensions && !hasInnerDimensions) {
      missingFields.push("variant.dimensions (either dimensions_outer or dimensions_inner with width_mm, height_mm, length_mm)");
    }

    return {
      isValid: missingFields.length === 0,
      missingFields,
    };
  }

  // Removed default eco score scaffolding for minimalism

  /**
   * Computes a cache key for the product. This includes picking relevant fields for eco scores (e.g excluding price, but including materials)
   * It then hashes the key to a string.
   *  */
  private computeCacheKey(product: MasterProduct, variant: Variant): string {
    const productKey = RELEVANT_PRODUCT_FIELDS.map(
      (field) => product[field]
    ).join("-");
    const variantKey = RELEVANT_VARIANT_FIELDS.map(
      (field) => variant[field]
    ).join("-");
    return crypto
      .createHash("sha256")
      .update(`${productKey}-${variantKey}`)
      .digest("hex");
  }
}
