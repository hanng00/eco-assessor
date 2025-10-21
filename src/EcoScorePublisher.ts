import {
    BatchProcessor,
    EventType,
    processPartialResponse,
} from "@aws-lambda-powertools/batch";
import { AttributeValue } from "@aws-sdk/client-dynamodb";
import {
    EventBridgeClient
} from "@aws-sdk/client-eventbridge";
import { unmarshall } from "@aws-sdk/util-dynamodb";
import { DynamoDBRecord, DynamoDBStreamHandler } from "aws-lambda";
import { ProductEcoAssessment } from "./core/domain/ProductEcoAssessment";

const eventBridge = new EventBridgeClient({});
const processor = new BatchProcessor(EventType.DynamoDBStreams);

interface DynamoDBItem {
  PK: string; // ECOSCORE#<productSku>#<variantSku>
  SK: string; // VERSION#<timestamp> or LATEST
  assessment: ProductEcoAssessment;
  createdAt: string;
  version: number;
}

const recordHandler = async (record: DynamoDBRecord): Promise<void> => {
  console.log("Processing record:", JSON.stringify(record, null, 2));

  try {
    const item = unmarshall(
      record.dynamodb?.NewImage as Record<string, AttributeValue>
    ) as DynamoDBItem;
    console.log("Item:", item);

    // Publis to event bridge respecting the data/metadata pattern we use
    /* await eventBridge.send(
      new PutEventsCommand({
        Entries: [
          {
            Source: 'pickler',
            DetailType: 'EcoScore',
            Detail: JSON.stringify({data: item, metadata: }),
            EventBusName: 'core-bus',
          },
        ],
      })
    ); */
  } catch (e) {
    console.error("Error processing record", e);
    throw e;
  }
};

export const handler: DynamoDBStreamHandler = async (event, context) => {
  return processPartialResponse(event, recordHandler, processor, { context });
};
