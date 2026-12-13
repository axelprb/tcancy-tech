import { z } from "zod";

// Thrown anywhere in a route; the error handler turns it into { error: { code, message, details } }.
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

// Validates untrusted input (body, query, params) and returns typed data, or a 400 with every problem found.
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    throw new HttpError(400, "VALIDATION_ERROR", "Invalid input", details);
  }
  return result.data;
}
