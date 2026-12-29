import type { SecretKey } from '../domain/SecretKey';

export interface KnockErrorDetails {
  readonly status: number;
  readonly code?: string;
  readonly type?: string;
  readonly message: string;
  readonly rawBody?: unknown;
}

export class KnockApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly type?: string;
  readonly details?: unknown;

  constructor(info: KnockErrorDetails) {
    super(info.message);
    this.name = 'KnockApiError';
    this.status = info.status;
    this.code = info.code;
    this.type = info.type;
    this.details = info.rawBody;
  }
}

function redactUnknown(value: unknown, secretKey: SecretKey): unknown {
  if (typeof value === 'string') {
    return secretKey.redact(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactUnknown(item, secretKey));
  }
  if (typeof value === 'object' && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = redactUnknown(v, secretKey);
    }
    return out;
  }
  return value;
}

export function buildKnockApiError(
  status: number,
  rawText: string,
  secretKey: SecretKey,
): KnockApiError {
  const safeText = secretKey.redact(rawText);

  let parsed: unknown;
  if (safeText.trim().length > 0) {
    try {
      parsed = JSON.parse(safeText);
    } catch {
      parsed = undefined;
    }
  }

  if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
    const envelope = redactUnknown(parsed, secretKey) as Record<string, unknown>;
    const code = typeof envelope.code === 'string' ? envelope.code : undefined;
    const type = typeof envelope.type === 'string' ? envelope.type : undefined;
    const apiMessage =
      typeof envelope.message === 'string'
        ? envelope.message
        : Array.isArray(envelope.errors)
          ? JSON.stringify(envelope.errors)
          : safeText;

    const codePrefix = code ? `[${code}] ` : '';
    return new KnockApiError({
      status,
      code,
      type,
      message: `Knock API error (${status}): ${codePrefix}${apiMessage}`,
      rawBody: envelope,
    });
  }

  const fallback = safeText.trim().length > 0 ? safeText.trim() : 'Unexpected error response';
  return new KnockApiError({
    status,
    message: `Knock API error (${status}): ${fallback}`,
    rawBody: safeText.trim().length > 0 ? safeText : undefined,
  });
}
