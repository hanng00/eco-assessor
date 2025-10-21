import {
  BatchProcessor,
  EventType,
  processPartialResponse,
} from "@aws-lambda-powertools/batch";
import { S3Client } from "@aws-sdk/client-s3";
import { SQSHandler, SQSRecord } from "aws-lambda";
import { LlmAttributeMapper } from "./adapters/mapping/LlmAttributeMapper";
import { OpenAIossStructuredExtractor } from "./adapters/OpenaiOssStructuredExtractor";
import { DynamoAssessmentRepository } from "./adapters/persistence/DynamoAssessmentRepository";
import { DynamoCacheRepository } from "./adapters/persistence/DynamoCacheRepository";
import { DynamoLifecycleRepository } from "./adapters/persistence/DynamoLifecycleRepository";
import { PicklerEcoDbProvider } from "./adapters/PicklerEcoDbProvider";
import { EcoAssessorService } from "./core/services/ecoAssessor/EcoAssessorService";
import { LifecycleMapper } from "./core/services/LifecycleMapper";
import { ProductCacheService } from "./core/services/ProductCacheService";
import { MasterProduct, Variant } from "./types/pim";

const processor = new BatchProcessor(EventType.SQS);

interface EventBody {
  PK: string;
  SK: string;
  product: MasterProduct;
  variant: Variant;
}

const LOCAL_DATA_PATH = "./docs/ecoDB20251014.json";
const tableName = process.env.DYNAMODB_TABLE!;

const recordHandler = async (record: SQSRecord) => {
  try {
    const { product, variant } = JSON.parse(record.body) as EventBody;

    const cacheRepo = new DynamoCacheRepository(tableName);
    const cacheService = new ProductCacheService(cacheRepo);

    const productSku = variant.sku || product.id;
    const isAlreadyProcessed = await cacheService.isProcessed(productSku, {
      product,
      variant,
    });

    /* if (isAlreadyProcessed) {
      console.log("⏭️ Skipping (unchanged):", { product_sku: productSku });
      return { skip: true }; // <--- mark as skipped
    } */

    const lifecycleMapper = new LifecycleMapper(
      new OpenAIossStructuredExtractor()
    );
    const productLifecycle = await lifecycleMapper.map({ product, variant });

    /* const ecoDbProvider = await PicklerEcoDbProvider.createFromFile(
      LOCAL_DATA_PATH
    ); */
    const ecoDbProvider = await PicklerEcoDbProvider.fromS3(
      new S3Client(),
      process.env.S3_BUCKET_NAME!,
      "eco-db-pickler.json"
    );
    const attributeMapper = new LlmAttributeMapper();
    const assessor = new EcoAssessorService(attributeMapper, ecoDbProvider);

    const assessment = await assessor.assess(productLifecycle, {
      methodology: "IDEMAT",
    });

    console.log(
      "✓ ProductEcoAssessment complete:",
      JSON.stringify(assessment, null, 2)
    );

    const lifecycleRepo = new DynamoLifecycleRepository(tableName);
    const assessmentRepo = new DynamoAssessmentRepository(tableName);

    await Promise.all([
      lifecycleRepo.save(productLifecycle),
      assessmentRepo.save(assessment),
    ]);

    // Mark as processed in cache to avoid reprocessing
    await cacheService.markAsProcessed(productSku, {
      product,
      variant,
    });

    return assessment;
  } catch (err) {
    console.error("❌ Record processing failed:", err);
    return { error: err }; // attach the error to this record only
  }
};

export const handler: SQSHandler = async (event, context) => {
  return processPartialResponse(event, recordHandler, processor, {
    context,
  });
};
