import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
    DynamoDBDocumentClient,
    GetCommand,
    PutCommand,
} from "@aws-sdk/lib-dynamodb";
import { EcoScore } from "../types/eco-score";

/**
 * Eco score Repository
 *
 * Responsible for caching incoming products, storing and retrieving computed eco scores.
 * We can also use it to store data from Pickler API, so we don't need to call it every time (and retain their data in case of failures)
 *  */
export interface IEcoScoreRepository {
  // Incoming product cache methods
  setCache<T>(key: string, value: T): Promise<void>;
  getCache<T>(key: string): Promise<T | null>;

  // Eco score methods
  setEcoScore(id: string, ecoScore: EcoScore): Promise<void>;
  getEcoScore(id: string): Promise<EcoScore | null>;
  getAllEcoScoreVersions(
    id: string
  ): Promise<Array<{ version: number; createdAt: string; ecoScore: EcoScore }>>;
}

export class DynamoDBEcoScoreRepository implements IEcoScoreRepository {
  private readonly docClient: DynamoDBDocumentClient;

  constructor(private readonly tableName: string) {
    const client = new DynamoDBClient({});
    this.docClient = DynamoDBDocumentClient.from(client);
  }

  async setCache<T>(key: string, value: T): Promise<void> {
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: { PK: `CACHE#${key}`, SK: key, value },
      })
    );
  }

  async getCache<T>(key: string): Promise<T | null> {
    const result = await this.docClient.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: `CACHE#${key}`, SK: key },
      })
    );
    return result.Item?.value || null;
  }

  async setEcoScore(id: string, ecoScore: EcoScore): Promise<void> {
    const now = new Date().toISOString();
    const timestamp = Date.now();

    // Store the latest version for quick access
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `ECOSCORE#${id}`,
          SK: "LATEST",
          ecoScore,
          createdAt: now,
          version: timestamp,
        },
      })
    );

    // Store the historical version for integrity
    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `ECOSCORE#${id}`,
          SK: `VERSION#${timestamp}`,
          ecoScore,
          createdAt: now,
          version: timestamp,
        },
      })
    );
  }

  async getEcoScore(id: string): Promise<EcoScore | null> {
    const result = await this.docClient.send(
      new GetCommand({
        TableName: this.tableName,
        Key: { PK: `ECOSCORE#${id}`, SK: "LATEST" },
      })
    );
    return result.Item ? (result.Item.ecoScore as EcoScore) : null;
  }

  async getAllEcoScoreVersions(
    id: string
  ): Promise<
    Array<{ version: number; createdAt: string; ecoScore: EcoScore }>
  > {
    const { QueryCommand } = await import("@aws-sdk/lib-dynamodb");

    const result = await this.docClient.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :sk)",
        ExpressionAttributeValues: {
          ":pk": `ECOSCORE#${id}`,
          ":sk": "VERSION#",
        },
        ScanIndexForward: false, // Get newest first
      })
    );

    return (
      result.Items?.map((item) => ({
        version: item.version as number,
        createdAt: item.createdAt as string,
        ecoScore: item.ecoScore as EcoScore,
      })) || []
    );
  }
}
