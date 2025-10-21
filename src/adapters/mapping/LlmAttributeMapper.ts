import {
  AttributeMapper,
  MappingResult,
  MappingResultSchema,
} from "@/core/ports/AttributeMapper";
import { withRetries } from "@/utils/retry";
import { summarize } from "@/utils/summarize";
import { bedrock } from "@ai-sdk/amazon-bedrock";
import { generateObject } from "ai";

/**
 * Candidate reference type
 */
type ReferenceCandidate = { id: string; data: Record<string, unknown> };

/**
 * LLM-based Attribute Mapper
 * Maps any source object to a reference using an LLM.
 */
export class LlmAttributeMapper implements AttributeMapper {
  private static readonly modelName = "openai.gpt-oss-120b-1:0";
  private static readonly model = bedrock(LlmAttributeMapper.modelName);
  private static readonly maxRetries = 2;

  getModelName(): string {
    return LlmAttributeMapper.modelName;
  }

  async map(
    source: object,
    references: ReferenceCandidate[],
    additionalInstructions?: string
  ): Promise<MappingResult> {
    if (!references?.length) {
      throw new Error("No reference candidates provided for mapping");
    }

    const referenceIds = references.map((r) => r.id);

    const basePrompt = this.getBasePrompt(
      source,
      references,
      referenceIds,
      additionalInstructions
    );

    const generateObjectArgs = {
      model: LlmAttributeMapper.model,
      schema: MappingResultSchema,
      temperature: 0,
      mode: "json" as const,
      streaming: false as const,
      messages: [{ role: "user" as const, content: basePrompt }],
    };
    const result = await withRetries(
      () => generateObject(generateObjectArgs),
      5
    );

    const chosenReference = references.find((r) => r.id === result.object.id);
    if (chosenReference) {
      return {
        id: result.object.id,
        name: result.object.name,
        rationale: result.object.rationale,
        confidence: result.object.confidence,
      };
    }

    throw new Error("Unexpected mapping failure");
  }

  /**
   * Generate the LLM prompt.
   * Uses summarized JSON to reduce token usage.
   */
  private getBasePrompt(
    source: object,
    references: ReferenceCandidate[],
    validIds: string[],
    additionalInstructions?: string
  ): string {
    const referencesText = references
      .map((r) => `- ID: ${r.id}\n  Data: ${summarize(r.data)}`)
      .join("\n\n");

    return `
  You are an environmental data expert tasked with mapping a source object to the best matching reference candidate.
  
  **Goal:** Identify the most appropriate reference from the allowed IDs: ${validIds.join(
    ", "
  )}.
  
  **Source Object:**  
  ${summarize(source)}
  
  **Reference Candidates:**  
  ${referencesText}
  
  **Guidance for Selection:**  
  - Choose the reference that best matches the source object semantically.  
  - Consider why other candidates are less appropriate and note distinguishing factors.  
  - Base your choice only on the information provided; do not invent data.  
  - Confidence should reflect how certain you are that this is the correct match.
  
  ${
    additionalInstructions
      ? `**Additional Instructions:**\n${additionalInstructions}\n`
      : ""
  }
  
  Focus entirely on the rationale for the choice. Do not worry about JSON formatting — the schema will handle that. Your explanation should be concise but comprehensive in 1-2 sentences.
    `.trim();
  }
}
