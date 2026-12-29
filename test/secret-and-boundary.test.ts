import assert from 'node:assert/strict';
import test from 'node:test';
import util from 'node:util';
import {
  BaseUrl,
  KNOCK_EU_BASE_URL,
  KNOCK_US_BASE_URL,
  parseKnockConfig,
} from '../src/domain/KnockConfig';
import { parseKnockOperation } from '../src/domain/OperationInput';
import { SecretKey } from '../src/domain/SecretKey';

test('SecretKey keeps #value opaque across stringification, JSON, inspect, and property enumeration', () => {
  const rawSecret = 'sk_test_super_secret_token_42';
  const parsed = SecretKey.parse(rawSecret);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const key = parsed.value;
  assert.equal(key.toAuthorizationHeader(), `Bearer ${rawSecret}`);
  assert.equal(String(key), '[REDACTED]');
  assert.equal(`${key}`, '[REDACTED]');
  assert.equal(key.valueOf(), '[REDACTED]');
  assert.equal(JSON.stringify({ key }), '{"key":"[REDACTED]"}');
  assert.equal(util.inspect(key), '[REDACTED]');
  assert.deepEqual(Object.keys(key), []);
  assert.deepEqual(Object.getOwnPropertyNames(key), []);
  assert.equal(Object.prototype.hasOwnProperty.call(key, 'value'), false);

  const leaked = `Failed with ${rawSecret} and encoded=${encodeURIComponent(rawSecret)}`;
  assert.equal(key.redact(leaked), 'Failed with [REDACTED] and encoded=[REDACTED]');
  assert.equal(key.redact(leaked).includes(rawSecret), false);
});

test('SecretKey rejects empty, non-string, and header-injection control characters', () => {
  assert.equal(SecretKey.parse('').ok, false);
  assert.equal(SecretKey.parse('   ').ok, false);
  assert.equal(SecretKey.parse(12345).ok, false);
  assert.equal(SecretKey.parse('sk_test_abc\r\nX-Injected: 1').ok, false);
  assert.equal(SecretKey.parse('sk_test_abc\n').ok, false);
});

test('BaseUrl and parseKnockConfig validate region, custom URL, and optional branch', () => {
  const us = parseKnockConfig({ apiKey: 'sk_test_1', region: 'us' });
  assert.equal(us.ok, true);
  if (us.ok) {
    assert.equal(us.value.baseUrl.toString(), KNOCK_US_BASE_URL);
    assert.equal(us.value.branch, undefined);
  }

  const eu = parseKnockConfig({ apiKey: 'sk_test_1', region: 'eu', branch: 'staging-branch' });
  assert.equal(eu.ok, true);
  if (eu.ok) {
    assert.equal(eu.value.baseUrl.toString(), KNOCK_EU_BASE_URL);
    assert.equal(eu.value.branch?.toHeaderValue(), 'staging-branch');
  }

  const custom = parseKnockConfig({
    apiKey: 'sk_test_1',
    region: 'custom',
    baseUrl: 'http://127.0.0.1:8080///',
  });
  assert.equal(custom.ok, true);
  if (custom.ok) {
    assert.equal(custom.value.baseUrl.toString(), 'http://127.0.0.1:8080');
    assert.equal(custom.value.baseUrl.resolve('/v1/users'), 'http://127.0.0.1:8080/v1/users');
  }

  assert.equal(parseKnockConfig({ apiKey: 'sk_test_1', region: 'custom', baseUrl: '' }).ok, false);
  assert.equal(parseKnockConfig({ apiKey: 'sk_test_1', region: 'mars' }).ok, false);
  assert.equal(BaseUrl.parse('ftp://api.knock.app').ok, false);
  assert.equal(BaseUrl.parse('https://user:pass@api.knock.app').ok, false);
  assert.equal(BaseUrl.parse('https://api.knock.app?foo=bar').ok, false);
  assert.equal(parseKnockConfig({ apiKey: 'sk_test_1', branch: 'bad\r\nbranch' }).ok, false);
});

test('parseKnockOperation validates required fields, JSON payloads, limits, and defaults', () => {
  const missingKey = parseKnockOperation({
    resource: 'workflow',
    operation: 'trigger',
    workflowKey: '   ',
    recipients: '["user_1"]',
  });
  assert.equal(missingKey.ok, false);
  if (!missingKey.ok) assert.equal(missingKey.error.field, 'workflowKey');

  const badRecipients = parseKnockOperation({
    resource: 'workflow',
    operation: 'trigger',
    workflowKey: 'welcome',
    recipients: '[]',
  });
  assert.equal(badRecipients.ok, false);
  if (!badRecipients.ok) assert.equal(badRecipients.error.field, 'recipients');

  const badData = parseKnockOperation({
    resource: 'workflow',
    operation: 'trigger',
    workflowKey: 'welcome',
    recipients: '["user_1"]',
    data: '{invalid-json',
  });
  assert.equal(badData.ok, false);
  if (!badData.ok) assert.equal(badData.error.field, 'data');

  const tooManySubs = parseKnockOperation({
    resource: 'object',
    operation: 'addSubscriptions',
    collection: 'projects',
    objectId: 'proj_1',
    recipients: Array.from({ length: 101 }, (_, i) => `user_${i}`),
  });
  assert.equal(tooManySubs.ok, false);
  if (!tooManySubs.ok) assert.equal(tooManySubs.error.field, 'recipients');

  const defaultPrefSet = parseKnockOperation({
    resource: 'user',
    operation: 'getPreferences',
    userId: 'user_42',
    preferenceSetId: '',
  });
  assert.equal(defaultPrefSet.ok, true);
  if (defaultPrefSet.ok && defaultPrefSet.value.resource === 'user' && defaultPrefSet.value.operation === 'getPreferences') {
    assert.equal(defaultPrefSet.value.preferenceSetId.raw(), 'default');
  }

  const badStatus = parseKnockOperation({
    resource: 'user',
    operation: 'listMessages',
    userId: 'user_42',
    status: ['delivered', 'nonexistent_status'],
  });
  assert.equal(badStatus.ok, false);
  if (!badStatus.ok) assert.equal(badStatus.error.field, 'status');

  const badPageSize = parseKnockOperation({
    resource: 'user',
    operation: 'listMessages',
    userId: 'user_42',
    pageSize: 51,
  });
  assert.equal(badPageSize.ok, false);
  if (!badPageSize.ok) assert.equal(badPageSize.error.field, 'pageSize');

  const badStrategy = parseKnockOperation({
    resource: 'user',
    operation: 'setPreferences',
    userId: 'user_42',
    persistenceStrategy: 'overwrite',
  });
  assert.equal(badStrategy.ok, false);
  if (!badStrategy.ok) assert.equal(badStrategy.error.field, 'persistenceStrategy');
});
