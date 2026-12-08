import { ValidationError } from "../errors.js";
import { exactKeys, requireBoundedString, requireRecord } from "../validation.js";

const ID_MAX = 128;
export interface ResourceViewCopyInputV1 {
  readonly projectId: string;
  readonly resourceId: string;
  readonly expectedRevision: number;
}

export function parseResourceViewCopyInput(value: unknown): ResourceViewCopyInputV1 {
  const input = shape(value, ["projectId", "resourceId", "expectedRevision"], "resource view copy input");
  return {
    projectId: id(input.projectId, "projectId"),
    resourceId: id(input.resourceId, "resourceId"),
    expectedRevision: positive(input.expectedRevision, "expectedRevision"),
  };
}

function shape(value: unknown, keys: readonly string[], label: string): Record<string, unknown> {
  const record = requireRecord(value, label);
  if (!exactKeys(record, keys)) invalid(`Malformed ${label}`);
  return record;
}

function id(value: unknown, label: string): string {
  return requireBoundedString(value, label, ID_MAX);
}

function positive(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 1) invalid(`${label} must be a positive integer`);
  return value as number;
}

function invalid(message: string): never {
  throw new ValidationError("invalid-input", message);
}
