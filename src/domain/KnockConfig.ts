import { err, ok, type ParseResult } from './ParseResult';
import { SecretKey } from './SecretKey';

export const KNOCK_US_BASE_URL = 'https://api.knock.app';
export const KNOCK_EU_BASE_URL = 'https://api.eu.knock.app';

export type KnockRegion = 'us' | 'eu' | 'custom';

const HEADER_UNSAFE_RE = /[\r\n\u0000]/;

export class BaseUrl {
  readonly #originAndPath: string;

  private constructor(originAndPath: string) {
    this.#originAndPath = originAndPath;
  }

  static parse(raw: unknown, field = 'baseUrl'): ParseResult<BaseUrl> {
    if (typeof raw !== 'string') {
      return err(field, 'must be a valid http or https URL');
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return err(field, 'must not be empty');
    }

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return err(field, 'must be a valid URL');
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return err(field, 'protocol must be https or http');
    }
    if (parsed.username !== '' || parsed.password !== '') {
      return err(field, 'must not embed credentials in the URL');
    }
    if (parsed.search !== '' || parsed.hash !== '') {
      return err(field, 'must not include query parameters or fragments');
    }

    const normalizedPath = parsed.pathname.replace(/\/+$/, '');
    return ok(new BaseUrl(`${parsed.origin}${normalizedPath}`));
  }

  resolve(pathWithQuery: string): string {
    const suffix = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;
    return `${this.#originAndPath}${suffix}`;
  }

  toString(): string {
    return this.#originAndPath;
  }
}

export class BranchSlug {
  readonly #value: string;

  private constructor(value: string) {
    this.#value = value;
  }

  static parseOptional(raw: unknown, field = 'branch'): ParseResult<BranchSlug | undefined> {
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
    return ok(new BranchSlug(trimmed));
  }

  toHeaderValue(): string {
    return this.#value;
  }
}

export interface RawKnockCredentials {
  readonly apiKey?: unknown;
  readonly region?: unknown;
  readonly baseUrl?: unknown;
  readonly branch?: unknown;
}

export interface KnockConfig {
  readonly secretKey: SecretKey;
  readonly baseUrl: BaseUrl;
  readonly branch?: BranchSlug;
}

function resolveRawBaseUrl(raw: RawKnockCredentials): ParseResult<string> {
  const region = raw.region;
  if (region === undefined || region === null || region === '') {
    if (typeof raw.baseUrl === 'string' && raw.baseUrl.trim().length > 0) {
      return ok(raw.baseUrl);
    }
    return ok(KNOCK_US_BASE_URL);
  }

  if (region === 'us') {
    return ok(KNOCK_US_BASE_URL);
  }
  if (region === 'eu') {
    return ok(KNOCK_EU_BASE_URL);
  }
  if (region === 'custom') {
    if (typeof raw.baseUrl !== 'string' || raw.baseUrl.trim().length === 0) {
      return err('baseUrl', 'is required when region is set to custom');
    }
    return ok(raw.baseUrl);
  }

  return err('region', 'must be "us", "eu", or "custom"');
}

export function parseKnockConfig(raw: unknown): ParseResult<KnockConfig> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return err('credentials', 'must be an object');
  }

  const input = raw as RawKnockCredentials;

  const keyResult = SecretKey.parse(input.apiKey, 'apiKey');
  if (!keyResult.ok) {
    return keyResult;
  }

  const rawBaseUrlResult = resolveRawBaseUrl(input);
  if (!rawBaseUrlResult.ok) {
    return rawBaseUrlResult;
  }

  const baseUrlResult = BaseUrl.parse(rawBaseUrlResult.value, 'baseUrl');
  if (!baseUrlResult.ok) {
    return baseUrlResult;
  }

  const branchResult = BranchSlug.parseOptional(input.branch, 'branch');
  if (!branchResult.ok) {
    return branchResult;
  }

  return ok({
    secretKey: keyResult.value,
    baseUrl: baseUrlResult.value,
    branch: branchResult.value,
  });
}
