export interface ValidationContract<TInput, TOutput> {
  readonly parseInput: (value: unknown) => TInput;
  readonly parseOutput: (value: unknown) => TOutput;
  readonly createOutputValidator?: (input: TInput) => OutputValidator<TOutput>;
}

export interface OutputValidator<TOutput> {
  parse(value: unknown): TOutput;
  end(): void;
}

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };
