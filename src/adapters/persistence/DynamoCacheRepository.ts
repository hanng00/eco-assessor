import { CacheRepository } from "@/core/ports/Cache.repository";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
} from "@aws-sdk/lib-dynamodb";

/**
 * DynamoDB implementation of CacheRepository
 *
 * Single-table design:
 * PK: CACHE#{productSku}#{hash}
 * SK: META
 *
 * Attributes:
 * - value: cached value (JSON)
 * - ttl: expiration timestamp (Unix epoch)
 */
export class DynamoCacheRepository implements CacheRepository {
  private readonly docClient: DynamoDBDocumentClient;

  constructor(private readonly tableName: string, client?: DynamoDBClient) {
    const dynamoClient = client || new DynamoDBClient({});
    this.docClient = DynamoDBDocumentClient.from(dynamoClient);
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.docClient.send(
      new GetCommand({
        TableName: this.tableName,
        Key: {
          PK: key,
          SK: "META",
        },
        ProjectionExpression: "PK", // Only check existence
      })
    );

    return !!result.Item;
  }

  async set(key: string, value: any, ttlSeconds?: number): Promise<void> {
    const item: Record<string, any> = {
      PK: key,
      SK: "META",
      type: "cache",
      value,
      createdAt: new Date().toISOString(),
    };

    // Add TTL if specified (DynamoDB TTL in seconds since epoch)
    if (ttlSeconds) {
      item.ttl = Math.floor(Date.now() / 1000) + ttlSeconds;
    }

    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: item,
      })
    );
  }

  async get<T>(key: string): Promise<T | null> {
    const result = await this.docClient.send(
      new GetCommand({
        TableName: this.tableName,
        Key: {
          PK: key,
          SK: "META",
        },
      })
    );

    if (!result.Item) {
      return null;
    }

    return result.Item.value as T;
  }

  async delete(key: string): Promise<void> {
    await this.docClient.send(
      new DeleteCommand({
        TableName: this.tableName,
        Key: {
          PK: key,
          SK: "META",
        },
      })
    );
  }
}
