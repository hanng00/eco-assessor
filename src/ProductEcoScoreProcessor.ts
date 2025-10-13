import {
  BatchProcessor,
  EventType,
  processPartialResponse,
} from "@aws-lambda-powertools/batch";
import { SQSHandler, SQSRecord } from "aws-lambda";
import { PicklerService } from "./clients/PicklerClient";
import { DynamoDBEcoScoreRepository } from "./repositories/eco-score-repository";
import { OpenAIoss120BAttributeMappingService } from "./services/attribute-mapper";
import { EcoScoreProcessor } from "./services/eco-score-processor";
import { MasterProduct, Variant } from "./types/pim";

const processor = new BatchProcessor(EventType.SQS);

interface EventBody {
  PK: string;
  SK: string;
  product: MasterProduct;
  variant: Variant;
}

const recordHandler = async (record: SQSRecord) => {
  console.log("Processing product event:", record.body, JSON.stringify(record));

  const { product, variant } = JSON.parse(record.body) as EventBody;

  try {
    const ecoScoreProcessor = new EcoScoreProcessor(
      new DynamoDBEcoScoreRepository(process.env.DYNAMODB_TABLE!),
      new PicklerService(),
      new OpenAIoss120BAttributeMappingService()
    );

    const ecoScore = await ecoScoreProcessor.process(product, variant);

    console.log("Eco score:", JSON.stringify(ecoScore));
  } catch (error) {
    console.error("Error processing eco score:", error);
    throw error;
  }
};

export const handler: SQSHandler = async (event, context) => {
  return processPartialResponse(event, recordHandler, processor, {
    context,
  });
};
