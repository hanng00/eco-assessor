import {
  ProductLifecycle,
  ProductLifecycleSchema,
} from "@/core/domain/ProductLifecycle";
import { LifecycleRepository } from "@/core/ports/Lifecycle.repository";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";

/**
 * DynamoDB implementation of LifecycleRepository
 *
 * Single-table design:
 * PK: PRODUCT#{productSku}
 * SK: LIFECYCLE#{timestamp}
 *
 * Attributes:
 * - version: auto-incrementing version number
 * - lifecycle: full ProductLifecycle JSON
 * - createdAt: ISO timestamp
 */
export class DynamoLifecycleRepository implements LifecycleRepository {
  private readonly docClient: DynamoDBDocumentClient;

  constructor(private readonly tableName: string, client?: DynamoDBClient) {
    const dynamoClient = client || new DynamoDBClient({});
    this.docClient = DynamoDBDocumentClient.from(dynamoClient);
  }

  async save(lifecycle: ProductLifecycle): Promise<void> {
    // Validate
    ProductLifecycleSchema.parse(lifecycle);

    const productSku = lifecycle.identity.sku || lifecycle.identity.name;
    const timestamp = new Date().toISOString();

    // Get current version count
    const versions = await this.listVersions(productSku);
    const version = versions.length + 1;

    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PRODUCT#${productSku}`,
          SK: `LIFECYCLE#${timestamp}`,
          type: "lifecycle",
          version,
          lifecycle,
          createdAt: timestamp,
        },
      })
    );
  }

  async getLatest(productSku: string): Promise<ProductLifecycle | null> {
    const result = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :sk)",
        ExpressionAttributeValues: {
          ":pk": `PRODUCT#${productSku}`,
          ":sk": "LIFECYCLE#",
        },
        ScanIndexForward: false, // Descending order (latest first)
        Limit: 1,
      })
    );

    if (!result.Items || result.Items.length === 0) {
      return null;
    }

    return result.Items[0].lifecycle as ProductLifecycle;
  }

  async listVersions(
    productSku: string
  ): Promise<Array<{ version: number; createdAt: string }>> {
    const result = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :sk)",
        ExpressionAttributeValues: {
          ":pk": `PRODUCT#${productSku}`,
          ":sk": "LIFECYCLE#",
        },
        ProjectionExpression: "version, createdAt",
        ScanIndexForward: false, // Latest first
      })
    );

    return (
      result.Items?.map((item) => ({
        version: item.version as number,
        createdAt: item.createdAt as string,
      })) || []
    );
  }
}
