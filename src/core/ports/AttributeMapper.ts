import { z } from "zod";

/**
 * General-purpose attribute mapper
 * Maps a source object to the best matching reference from a list of candidates
 *
 * Flexible and adaptable - the assessor can pass any source/reference structure
 * with custom context for domain-specific mapping instructions
 */
export interface AttributeMapper {
  getModelName(): string;
  
  /**
   * Map a source object to the best matching reference
   *
   * @param source - The object to map (e.g., material description, transport mode, region)
   * @param references - List of candidate references with their IDs
   * @param custom_context - Optional domain-specific instructions for the mapping
   * @returns The best matching reference ID with rationale and metadata
   */
  map(
    source: object,
    references: Array<{ id: string; data: object }>,
    custom_context?: string
  ): Promise<MappingResult>;
}

export const MappingResultSchema = z.object({
  id: z.string().describe("The ID of the best matching reference"),
  name: z.string().describe("Human-readable name of the matched reference"),
  rationale: z
    .string()
    .describe(
      "Why this reference was chosen. Comprehensive and detailed in 1-2 sentences. Include the reasoning for why other candidates were rejected."
    ),
  confidence: z.number().min(0).max(1).describe("The confidence in the mapping"),
});

export type MappingResult = z.infer<typeof MappingResultSchema>;
