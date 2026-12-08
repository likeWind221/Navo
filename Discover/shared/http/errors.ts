export class ValidationError extends Error {
  constructor(readonly code: "invalid-input" | "invalid-output", message: string) {
    super(message);
    this.name = "ValidationError";
  }
}
