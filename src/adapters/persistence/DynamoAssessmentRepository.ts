import {
  ProductEcoAssessment,
  ProductEcoAssessmentSchema,
} from "@/core/domain/ProductEcoAssessment";
import { AssessmentRepository } from "@/core/ports/Assessment.repository";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand
} from "@aws-sdk/lib-dynamodb";

/**
 * DynamoDB implementation of AssessmentRepository
 *
 * Single-table design:
 * PK: PRODUCT#{productSku}
 * SK: ASSESSMENT#{timestamp}
 *
 * Attributes:
 * - assessment: full ProductEcoAssessment JSON
 * - assessedAt: ISO timestamp
 * - grade: letter grade (for quick filtering)
 * - methodology: assessment methodology
 * - carbonFootprint: numeric value (for sorting/filtering)
 * - ecoCost: numeric value (for sorting/filtering)
 */
export class DynamoAssessmentRepository implements AssessmentRepository {
  private readonly docClient: DynamoDBDocumentClient;

  constructor(private readonly tableName: string, client?: DynamoDBClient) {
    const dynamoClient = client || new DynamoDBClient({});
    this.docClient = DynamoDBDocumentClient.from(dynamoClient);
  }

  async save(assessment: ProductEcoAssessment): Promise<void> {
    // Validate
    ProductEcoAssessmentSchema.parse(assessment);

    const productSku = assessment.lifecycleReference.sku;
    const createdAt = assessment.createdAt;

    await this.docClient.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          PK: `PRODUCT#${productSku}`,
          SK: `ASSESSMENT#${createdAt}`,
          type: "assessment",
          assessment,
          createdAt,
          methodology: assessment.assessmentConfig.methodology,
          carbonFootprint: assessment.totals.perKg.carbonFootprintKgCo2eq,
          ecoCost: assessment.totals.perKg.ecoCostEur,
        },
      })
    );
  }
}
