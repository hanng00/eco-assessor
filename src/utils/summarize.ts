import * as YAML from "yaml";

export function summarize(obj: any): string {
  return YAML.stringify(obj);
}
