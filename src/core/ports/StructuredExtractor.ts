import { z, ZodType } from "zod";

export interface IStructuredExtractor {
  extract<T extends ZodType>(data: object, schema: T): Promise<z.infer<T>>;
}
