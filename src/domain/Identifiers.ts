import { err, ok, type ParseResult } from './ParseResult';

const HEADER_UNSAFE_RE = /[\r\n\u0000]/;

export class NonEmptyIdentifier {
  readonly #value: string;

  private constructor(value: string) {
    this.#value = value;
  }

  static parse(raw: unknown, field: string): ParseResult<NonEmptyIdentifier> {
    if (typeof raw !== 'string') {
      return err(field, 'must be a non-empty string');
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return err(field, 'must not be empty');
    }
    return ok(new NonEmptyIdentifier(trimmed));
  }

  static parseWithDefault(
    raw: unknown,
    defaultValue: string,
    field: string,
  ): ParseResult<NonEmptyIdentifier> {
    if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) {
      return NonEmptyIdentifier.parse(defaultValue, field);
    }
    return NonEmptyIdentifier.parse(raw, field);
  }

  raw(): string {
    return this.#value;
  }

  encodedPathSegment(): string {
    return encodeURIComponent(this.#value);
  }
}

export class HeaderToken {
  readonly #value: string;

  private constructor(value: string) {
    this.#value = value;
  }

  static parseOptional(raw: unknown, field: string): ParseResult<HeaderToken | undefined> {
    if (raw === undefined || raw === null) {
      return ok(undefined);
    }
    if (typeof raw !== 'string') {
      return err(field, 'must be a string');
    }
    if (HEADER_UNSAFE_RE.test(raw)) {
      return err(field, 'must not contain control characters');
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return ok(undefined);
    }
    return ok(new HeaderToken(trimmed));
  }

  value(): string {
    return this.#value;
  }
}
