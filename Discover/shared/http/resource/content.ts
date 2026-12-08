import { ValidationError } from "../errors.js";
import type { ValidationContract, OutputValidator } from "../shape.js";
import {
  parseContentCancelInput,
  parseContentCancelResult,
  parseContentRetryInput,
  parseContentRetryResult,
} from "./content/validation.js";

export const resourceContentRetryContract: ValidationContract<ResourceContentRetryInputV1, ResourceContentRetryResultV1> = Object.freeze({
  name: "resource.content.retry.v1",
  parseInput: parseContentRetryInput,
  parseOutput: parseContentRetryResult,
  createOutputValidator: () => singleOutput(parseContentRetryResult),
});

export const resourceContentCancelContract: ValidationContract<ResourceContentCancelInputV1, ResourceContentCancelResultV1> = Object.freeze({
  name: "resource.content.cancel.v1",
  parseInput: parseContentCancelInput,
  parseOutput: parseContentCancelResult,
  createOutputValidator: () => singleOutput(parseContentCancelResult),
});

export interface ResourceContentRetryInputV1 {
  readonly projectId: string;
  readonly resourceId: string;
  readonly expectedRevision: number;
}

export interface ResourceContentRetryResultV1 {
  readonly projectId: string;
  readonly resourceId: string;
  readonly revision: number;
  readonly assetGeneration: number;
  readonly status: "accepted";
  readonly contentStatus: "pending";
}

export interface ResourceContentCancelInputV1 {
  readonly projectId: string;
  readonly resourceId: string;
  readonly expectedRevision: number;
}

export interface ResourceContentCancelResultV1 {
  readonly projectId: string;
  readonly resourceId: string;
  readonly revision: number;
  readonly assetGeneration: number;
  readonly status: "requested" | "not-active";
}

function singleOutput<T>(parse: (value: unknown) => T): OutputValidator<T> {
  let received = false;
  return {
    parse(value) {
      if (received) throw new ValidationError("invalid-output", "Resource content retry method returns exactly one item");
      received = true;
      return parse(value);
    },
    end() {
      if (!received) throw new ValidationError("invalid-output", "Resource content retry method ended without a result");
    },
  };
}
