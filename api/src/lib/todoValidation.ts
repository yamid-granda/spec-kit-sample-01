import { z } from 'zod';

export const todoDescriptionSchema = z
  .string({ error: 'Description is required' })
  .trim()
  .min(1, 'Description is required');

export const todoWriteSchema = z.strictObject({
  description: todoDescriptionSchema,
});

export type TodoWriteInput = z.infer<typeof todoWriteSchema>;

export type TodoWriteParseResult =
  | { success: true; data: TodoWriteInput }
  | { success: false; fieldErrors: Record<string, string> };

export function parseTodoWriteInput(input: unknown): TodoWriteParseResult {
  const result = todoWriteSchema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data };
  }

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join('.') : 'body';
    if (!(key in fieldErrors)) {
      fieldErrors[key] = issue.message;
    }
  }
  return { success: false, fieldErrors };
}

export function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}
