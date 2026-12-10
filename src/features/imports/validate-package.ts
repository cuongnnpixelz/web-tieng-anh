import Ajv2020, { type ErrorObject } from "ajv/dist/2020.js";
import schema from "../../../contracts/reading-import.schema.json" with { type: "json" };

const ajv = new Ajv2020({ allErrors: true });
ajv.addFormat("uuid", /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i);
const validate = ajv.compile(schema);

export function validateImportShape(
  candidate: unknown,
): { ok: true } | { ok: false; issues: ErrorObject[] } {
  if (validate(candidate)) return { ok: true };
  return { ok: false, issues: [...(validate.errors ?? [])] };
}
