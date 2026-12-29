import { err, ok, type ParseResult } from './ParseResult';

const CONTROL_CHARS_RE = /[\r\n\u0000]/;
const REDACTED_TEXT = '[REDACTED]';
const INSPECT_CUSTOM = Symbol.for('nodejs.util.inspect.custom');

export class SecretKey {
  readonly #value: string;

  private constructor(value: string) {
    this.#value = value;
  }

  static parse(raw: unknown, field = 'apiKey'): ParseResult<SecretKey> {
    if (typeof raw !== 'string') {
      return err(field, 'must be a non-empty string');
    }
    if (CONTROL_CHARS_RE.test(raw)) {
      return err(field, 'must not contain control characters');
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return err(field, 'must not be empty');
    }
    return ok(new SecretKey(trimmed));
  }

  toAuthorizationHeader(): string {
    return `Bearer ${this.#value}`;
  }

  redact(input: string): string {
    let output = input.split(this.#value).join(REDACTED_TEXT);
    const encoded = encodeURIComponent(this.#value);
    if (encoded !== this.#value) {
      output = output.split(encoded).join(REDACTED_TEXT);
    }
    return output;
  }

  toString(): string {
    return REDACTED_TEXT;
  }

  toJSON(): string {
    return REDACTED_TEXT;
  }

  valueOf(): string {
    return REDACTED_TEXT;
  }

  [INSPECT_CUSTOM](): string {
    return REDACTED_TEXT;
  }
}
