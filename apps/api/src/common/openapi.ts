import { z } from 'zod';

/** A Zod schema as an OpenAPI response schema, so the contract and the types can't drift apart. */
export function responseSchema(schema: z.ZodType) {
  const { $schema: _, ...json } = z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    io: 'output',
  });
  return json as Record<string, unknown>;
}
