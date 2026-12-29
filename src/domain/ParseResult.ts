export interface ParseError {
  readonly field: string;
  readonly reason: string;
}

export type ParseResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: ParseError };

export function ok<T>(value: T): ParseResult<T> {
  return { ok: true, value };
}

export function err<T = never>(field: string, reason: string): ParseResult<T> {
  return { ok: false, error: { field, reason } };
}

export function formatParseError(error: ParseError): string {
  return `Invalid "${error.field}": ${error.reason}`;
}

export function assertNever(value: never): never {
  throw new Error(`Unhandled discriminant: ${String(value)}`);
}
