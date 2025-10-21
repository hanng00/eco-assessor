import { getOpenRouteServiceApiKey } from "@/utils/secrets";
import { z } from "zod";
import {
  Component,
  ComponentSchema,
  EndOfLifeSchema,
  IdentitySchema,
  PackagingData,
  PackagingDataSchema,
  ProductLifecycle,
  ProductLifecycleSchema,
  Transport,
  TransportLeg,
  TransportSchema,
} from "../domain/ProductLifecycle";
import { IStructuredExtractor } from "../ports/StructuredExtractor";
import { RoutePlanner } from "./RoutePlanner";

type TransportLegWithoutComputedFields = Omit<
  TransportLeg,
  "distanceKm" | "payload"
> & {
  payload: {
    componentIds: string[];
    massKg?: number;
    volumeM3?: number;
  };
};

type TransportWithoutComputedFields = {
  legs: TransportLegWithoutComputedFields[];
};

/**
 * Maps a general internal product data object to a ProductLifecycle object.
 *
 * Uses sequential extraction to improve reliability:
 * 1. Extract basic identity and packaging data
 * 2. Extract complex components
 * 3. Extract transport and end-of-life
 */
export class LifecycleMapper {
  private routePlanner: RoutePlanner;

  constructor(private readonly structuredExtractor: IStructuredExtractor) {
    this.routePlanner = new RoutePlanner(getOpenRouteServiceApiKey());
  }

  async map(productData: object): Promise<ProductLifecycle> {
    console.log("1/4: Extracting identity and packaging data...");
    const basicInfo = await this.extractBasicInfo(productData);

    console.log("2/4: Extracting components...");
    const components = await this.extractComponents(productData);

    console.log("3/4: Extracting transport...");
    // Needs basicInfo to determine processing locations
    // Needs components since it's maps componentIds into transportation legs
    const transport = await this.extractTransport({
      basicInfo,
      components,
      productData,
    });

    console.log("4/4: Extracting end-of-life...");
    const endOfLife = await this.extractEndOfLife(productData);

    // Calculate distances and payload for transport legs deterministically
    console.log("- Computing transport distances and payload...");
    const transportWithComputedFields = await this.computeTransportFields(
      transport,
      components,
      basicInfo.identity,
      basicInfo.packagingData
    );

    // Assemble complete lifecycle
    const productLifecycle: ProductLifecycle = {
      identity: basicInfo.identity,
      packagingData: basicInfo.packagingData,
      components,
      transport: transportWithComputedFields,
      endOfLife,
    };

    // Validate complete structure
    console.log(
      `Validating product lifecycle: ${JSON.stringify(
        productLifecycle,
        null,
        2
      )}`
    );
    return ProductLifecycleSchema.parse(productLifecycle);
  }

  /**
   * Phase 1: Extract basic identity and packaging structure
   */
  private async extractBasicInfo(productData: object) {
    const schema = z.object({
      identity: IdentitySchema,
      packagingData: PackagingDataSchema.describe(
        "Extract packaging data including transport unit (pallet) information. " +
          "For pallet: use the GROSS WEIGHT (weightKg) and ASSEMBLED DIMENSIONS (dimensionsCm), " +
          "not the flat/folded product dimensions. The pallet is the transport unit."
      ),
    });

    return await this.structuredExtractor.extract(productData, schema);
  }

  /**
   * Phase 2: Extract all components with their materials and processing
   */
  private async extractComponents(productData: object) {
    const schema = z.object({
      components: z.array(ComponentSchema).min(1),
    });

    const result = await this.structuredExtractor.extract(productData, schema);
    return result.components;
  }

  /**
   * Phase 3a: Extract transport information (without computed fields)
   * LLM only provides componentIds; massKg and volumeM3 are computed deterministically
   */
  private async extractTransport(productData: object) {
    // Create schema that omits distanceKm, massKg, and volumeM3 (computed fields)
    const TransportPayloadSchemaForExtraction = z.object({
      componentIds: z.string().array(),
      massKg: z
        .number()
        .optional()
        .describe(
          "Mass of the payload in kilograms on the transport leg. Includes product and packaging. ONLY fill if explicitly provided by the source data."
        ),
      volumeM3: z
        .number()
        .optional()
        .describe(
          "Volume of the payload in cubic meters on the transport leg. Includes product and packaging. ONLY fill if explicitly provided by the source data."
        ),
    });

    const TransportLegSchemaForExtraction = TransportSchema.shape.legs.element
      .omit({ distanceKm: true })
      .extend({
        payload: TransportPayloadSchemaForExtraction,
      });

    const schema = z.object({
      transport: z.object({
        legs: TransportLegSchemaForExtraction.array(),
      }),
    });

    const result = await this.structuredExtractor.extract(productData, schema);
    return result.transport;
  }

  /**
   * Compute distances and payload for transport legs deterministically.
   * - distanceKm: calculated via RoutePlanner
   * - massKg and volumeM3: calculated from componentIds using pallet-based allocation
   */
  private async computeTransportFields(
    transport: TransportWithoutComputedFields,
    components: Component[],
    identity: z.infer<typeof IdentitySchema>,
    packagingData: PackagingData
  ): Promise<Transport> {
    const legsWithComputedFields = await Promise.all(
      transport.legs.map(async (leg) => {
        // 1. Calculate distance using RoutePlanner
        const distanceKm = await this.routePlanner.calculateDistanceKm(
          leg.from,
          leg.to,
          leg.mode
        );
        console.log(`Distance for leg ${leg.id}: ${distanceKm}`);

        // 2. Calculate payload mass and volume from componentIds
        const payload = this.calculatePayload(
          leg.payload.componentIds,
          components,
          identity,
          packagingData
        );

        return {
          ...leg,
          distanceKm: distanceKm ? distanceKm : 0,
          payload: {
            ...leg.payload,
            massKg: payload.massKg,
            volumeM3: payload.volumeM3,
          },
        };
      })
    );

    return {
      legs: legsWithComputedFields,
    };
  }

  /**
   * Calculate payload mass and volume for a transport leg based on componentIds.
   *
   * Uses pallet-based allocation: calculates impact for entire transport unit (pallet),
   * then allocates to individual products. This matches Pickler's LCA methodology.
   */
  private calculatePayload(
    componentIds: string[],
    components: Component[],
    identity: z.infer<typeof IdentitySchema>,
    packagingData: PackagingData
  ): { massKg: number; volumeM3: number } {
    // Try to use explicit pallet data first (preferred)
    if (packagingData.pallet?.weightKg && packagingData.pallet?.dimensionsCm) {
      const palletMassKg = packagingData.pallet.weightKg;
      const palletVolumeM3 = this.calculateVolume(
        packagingData.pallet.dimensionsCm
      );

      // Calculate or use provided products per pallet
      const productsPerPallet =
        packagingData.pallet.productsPerPallet ||
        this.estimateProductsPerPallet();

      // Calculate per-product allocation from pallet
      const perProductMassKg = palletMassKg / productsPerPallet;
      const perProductVolumeM3 = palletVolumeM3 / productsPerPallet;

      console.log(`Pallet-based payload calculation:`, {
        palletMassKg,
        palletVolumeM3,
        palletDensity: `${(palletMassKg / palletVolumeM3).toFixed(2)} kg/m³`,
        productsPerPallet,
        perProductMassKg: perProductMassKg.toFixed(3),
        perProductVolumeM3: perProductVolumeM3.toFixed(6),
        perProductDensity: `${(perProductMassKg / perProductVolumeM3).toFixed(
          2
        )} kg/m³`,
      });

      return {
        massKg: perProductMassKg,
        volumeM3: perProductVolumeM3,
      };
    }

    // Fallback: estimate pallet from reasonable defaults and allocate per-product
    const DEFAULT_PALLET_TARE_KG = 25; // empty pallet
    const DEFAULT_PALLET_DIMENSIONS = {
      lengthCm: 120,
      widthCm: 80,
      heightCm: 180,
    };

    const palletDims =
      packagingData.pallet?.dimensionsCm || DEFAULT_PALLET_DIMENSIONS;

    const productMassKg = identity.massG / 1000; // includes all components

    // Estimate or use provided products-per-pallet
    const productsPerPallet =
      packagingData.pallet?.productsPerPallet ||
      this.estimateProductsPerPallet();

    // Compute pallet gross mass: tare + productMass * count
    const palletMassKg =
      DEFAULT_PALLET_TARE_KG + productMassKg * productsPerPallet;
    const palletVolumeM3 = this.calculateVolume(palletDims);

    const perProductMassKg = palletMassKg / productsPerPallet;
    const perProductVolumeM3 = palletVolumeM3 / productsPerPallet;

    console.warn(
      `Pallet fallback used (no weight provided). Defaults applied where missing.`
    );
    console.log(`Pallet-fallback payload calculation:`, {
      palletMassKg,
      palletVolumeM3,
      palletDensity: `${(palletMassKg / palletVolumeM3).toFixed(2)} kg/m³`,
      productsPerPallet,
      perProductMassKg: perProductMassKg.toFixed(3),
      perProductVolumeM3: perProductVolumeM3.toFixed(6),
      perProductDensity: `${(perProductMassKg / perProductVolumeM3).toFixed(
        2
      )} kg/m³`,
    });

    return {
      massKg: perProductMassKg,
      volumeM3: perProductVolumeM3,
    };
  }

  /**
   * Estimate how many products fit on a pallet.
   * Uses simple fallback to 100 products per pallet (matches Pickler's methodology).
   * Product dimensions are unreliable for estimation due to stacking patterns, packaging, etc.
   */
  private estimateProductsPerPallet(): number {
    // Simple fallback: 100 products per pallet (matches Pickler's approach)
    // This avoids the complexity and unreliability of dimension-based calculations
    return 100;
  }

  /**
   * Convert dimensions from centimeters to cubic meters
   */
  private calculateVolume(dimensions: {
    lengthCm: number;
    widthCm: number;
    heightCm: number;
  }): number {
    return (
      (dimensions.lengthCm * dimensions.widthCm * dimensions.heightCm) /
      1_000_000
    ); // cm³ to m³
  }

  /**
   * Phase 3b: Extract end-of-life information
   */
  private async extractEndOfLife(productData: object) {
    const schema = z.object({
      endOfLife: EndOfLifeSchema,
    });

    const result = await this.structuredExtractor.extract(productData, schema);
    return result.endOfLife;
  }
}
