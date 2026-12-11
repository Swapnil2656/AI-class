import { ApiError } from '../utils/ApiError.js';

const PARTS = ['params', 'query', 'body'];

/**
 * Validates request parts with Zod schemas before the controller runs (docs/architecture.md §5.7).
 *
 *   router.post('/', validate({ body: createCompanySchema }), controller.create)
 *
 * On success the parsed (coerced, stripped) values are available as:
 *   req.body             — replaced with the parsed body
 *   req.validatedParams  — parsed route params
 *   req.validatedQuery   — parsed query (Express 5 makes req.query read-only)
 * On failure it throws a 400 VALIDATION_ERROR listing every invalid field.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    const details = [];
    const parsed = {};

    for (const part of PARTS) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        parsed[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          const path = issue.path.join('.');
          if (issue.code === 'unrecognized_keys') {
            // Strict schemas: name each unexpected field (e.g. "role" on register).
            for (const key of issue.keys) {
              const field = path ? `${path}.${key}` : key;
              details.push({ location: part, field, message: 'is not allowed' });
            }
          } else {
            details.push({ location: part, field: path, message: issue.message });
          }
        }
      }
    }

    if (details.length > 0) throw ApiError.validation(details);

    if (parsed.body !== undefined) req.body = parsed.body;
    if (parsed.params !== undefined) req.validatedParams = parsed.params;
    if (parsed.query !== undefined) req.validatedQuery = parsed.query;
    next();
  };
}
