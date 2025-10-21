import { ProductEcoAssessment } from "../domain/ProductEcoAssessment";

/**
 * Repository for persisting ProductEcoAssessment
 */
export interface AssessmentRepository {
  /**
   * Save an eco assessment
   */
  save(assessment: ProductEcoAssessment): Promise<void>;
}
