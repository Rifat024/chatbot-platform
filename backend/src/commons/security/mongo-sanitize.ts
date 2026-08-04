/**
 * Strips Mongo operator keys ($ / .) from request payloads to prevent
 * NoSQL operator-injection through JSON bodies and query params.
 * Registered as a Fastify `preValidation` hook.
 */
export function sanitizeMongoOperators(value: any): any {
  if (Array.isArray(value)) {
    return value.map(sanitizeMongoOperators);
  }
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        delete value[key];
      } else {
        value[key] = sanitizeMongoOperators(value[key]);
      }
    }
  }
  return value;
}
