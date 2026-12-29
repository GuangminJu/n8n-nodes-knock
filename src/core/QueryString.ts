export type QueryPrimitive = string | number | boolean;
export type QueryValue =
  | QueryPrimitive
  | ReadonlyArray<QueryPrimitive>
  | ReadonlyArray<Record<string, QueryPrimitive | undefined>>
  | undefined;

export type QueryParams = Record<string, QueryValue>;

/**
 * Serializes query parameters to match Knock's Phoenix/Plug API conventions:
 * - Primitive arrays use bracket notation (`status[]=delivered&status[]=sent`),
 *   because indexed primitives (`status[0]`) are misparsed as maps by Plug.
 * - Arrays of objects use indexed notation (`objects[0][id]=1&objects[0][collection]=teams`).
 */
export function serializeKnockQuery(params?: QueryParams): string {
  if (!params) {
    return '';
  }

  const pairs: string[] = [];

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }

    if (Array.isArray(value)) {
      if (value.length === 0) {
        continue;
      }

      const first = value[0];
      if (typeof first === 'object' && first !== null) {
        const objectItems = value as ReadonlyArray<Record<string, QueryPrimitive | undefined>>;
        for (let i = 0; i < objectItems.length; i += 1) {
          for (const [subKey, subVal] of Object.entries(objectItems[i])) {
            if (subVal === undefined) {
              continue;
            }
            pairs.push(
              `${encodeURIComponent(`${key}[${i}][${subKey}]`)}=${encodeURIComponent(String(subVal))}`,
            );
          }
        }
      } else {
        const primitiveItems = value as ReadonlyArray<QueryPrimitive>;
        for (const item of primitiveItems) {
          pairs.push(`${encodeURIComponent(`${key}[]`)}=${encodeURIComponent(String(item))}`);
        }
      }
      continue;
    }

    pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }

  return pairs.join('&');
}
