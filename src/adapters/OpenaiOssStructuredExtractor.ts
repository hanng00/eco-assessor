import { IStructuredExtractor } from "@/core/ports/StructuredExtractor";
import { withRetries } from "@/utils/retry";
import { bedrock } from "@ai-sdk/amazon-bedrock";
import { generateObject } from "ai";
import { z } from "zod";

export class OpenAIossStructuredExtractor implements IStructuredExtractor {
  async extract<T extends z.ZodType>(
    data: object,
    schema: T
  ): Promise<z.infer<T>> {
    const options = {
      model: bedrock("openai.gpt-oss-120b-1:0"),
      temperature: 0,
      mode: "json" as const,
      streaming: false as const,
      schema,
      messages: [
        {
          role: "system" as const,
          content:
            "You are an environmental data expert. Extract a JSON object matching the following schema.",
        },
        { role: "user" as const, content: JSON.stringify(data) },
      ],
    };
    const result = await withRetries(() => generateObject(options), 5);
    return result.object;
  }
}
