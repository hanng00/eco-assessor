import { bedrock } from "@ai-sdk/amazon-bedrock";
import { generateObject } from "ai";
import { z } from "zod";
import { retry } from "../utils/retry";

export type TargetKey = string;

export type AttributeMappingResult = {
  key: TargetKey;
  rationale: string;
};

export interface IAttributeMappingService {
  map(
    source: object,
    references: Record<TargetKey, object>[]
  ): Promise<AttributeMappingResult>;
}

export class OpenAIoss120BAttributeMappingService
  implements IAttributeMappingService
{
  async map(
    source: object,
    references: Record<TargetKey, object>[]
  ): Promise<AttributeMappingResult> {
    const SYSTEM_PROMPT = `
    You are a helpful assistant that maps attributes to references.
    You will be given a source object and a list of references.
    You need to return the key of the reference that best matches the source, including the rationale for the mapping.
    `;

    const options = {
      model: bedrock("openai.gpt-oss-120b-1:0"),
      schema: z.object({
        key: z
          .string()
          .describe("The key of the reference that best matches the source"),
        rationale: z
          .string()
          .describe(
            "The rationale for the mapping. Keep it short and concise."
          ),
      }),
      messages: [
        { role: "system" as const, content: SYSTEM_PROMPT },
        {
          role: "user" as const,
          content: JSON.stringify({ source, references }),
        },
      ],
    };

    const result = await retry(() => generateObject(options));

    return {
      key: result.object.key,
      rationale: result.object.rationale,
    };
  }
}
