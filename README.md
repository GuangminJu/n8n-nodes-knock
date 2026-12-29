# n8n-nodes-knock

Community [n8n](https://n8n.io) node for the [Knock](https://knock.app) v1 REST API (Workflows, Users, Objects, Subscriptions, and Messages), written in strict TypeScript with zero external runtime dependencies and `usableAsTool: true` for n8n AI Agent workflows.

Because it ships with no external runtime dependencies (only `peerDependencies: { "n8n-workflow": "*" }` and native Node `fetch`), it satisfies n8n Cloud's dependency requirement for verified community nodes.

## Operations

| Resource | Operation | Knock v1 Endpoint | Notes |
| --- | --- | --- | --- |
| **Workflow** | Trigger | `POST /v1/workflows/{key}/trigger` | `recipients`, optional `actor`, `data`, `tenant`, `cancellation_key`, `Idempotency-Key` header, `sandboxMode`, `skipDelay` |
| **Workflow** | Cancel | `POST /v1/workflows/{key}/cancel` | `cancellation_key`, optional `recipients`; handles `204 No Content` |
| **User** | Identify | `PUT /v1/users/{id}` | Upsert user profile fields, `channel_data`, `preferences`, and custom properties |
| **User** | Get | `GET /v1/users/{id}` | Retrieve a user by ID |
| **User** | Get Preferences | `GET /v1/users/{id}/preferences/{set}` | Defaults to `default` preference set; optional `tenant` query param |
| **User** | Set Preferences | `PUT /v1/users/{id}/preferences/{set}` | Configure `channel_types`, `channels`, `workflows`, `categories`, `commercial_subscribed`, and persistence strategy |
| **User** | List Messages | `GET /v1/users/{id}/messages` | Phoenix/Plug bracket-array filters (`status[]`, `engagement_status[]`, `workflow_categories[]`, `message_ids[]`), `inserted_at.*` bounds, and `page_info.after` auto-pagination with cycle guard |
| **Object** | Set | `PUT /v1/objects/{collection}/{id}` | Upsert an object with profile, `channel_data`, `preferences`, and custom properties |
| **Object** | Get | `GET /v1/objects/{collection}/{id}` | Retrieve an object by collection and ID |
| **Object** | Add Subscriptions | `POST /v1/objects/{collection}/{id}/subscriptions` | Subscribe recipients to an object with optional subscription properties |
| **Message** | Get | `GET /v1/messages/{id}` | Retrieve message status and metadata |
| **Message** | Get Content | `GET /v1/messages/{id}/content` | Retrieve rendered message content |

Supports multi-item execution with `pairedItem` tracking, `continueOnFail`, Knock JSON/text error parsing, and strict boundary validation before requests leave n8n.

## Credentials (`KnockApi`)

- **Secret API Key**: Knock secret key (`sk_test_...` / `sk_live_...`), password-masked in n8n and sent as `Authorization: Bearer <key>`.
- **Region**: US (`https://api.knock.app`), EU (`https://api.eu.knock.app`), or **Custom Base URL**.
- **Branch**: Optional Knock branch slug sent via the `X-Knock-Branch` header.

The credential test calls `GET /v1/users?page_size=1`.

## Secret Handling

`SecretKey` stores the API key in an ECMAScript private `#value` field with no raw getter, rejects `\r`, `\n`, and `\0` control characters before trimming, returns `[REDACTED]` across `toString()`, `toJSON()`, `valueOf()`, and `util.inspect`, and scrubs raw and URL-encoded occurrences from HTTP errors and `continueOnFail` item payloads.

## Example Workflow

`examples/webhook-event-to-knock-workflow.json` is an importable 4-node n8n workflow (`Receive Application Event` Webhook -> `Knock: Identify Recipient` -> `Knock: Trigger Multi-Channel Workflow` with `cancellationKey` and `idempotencyKey` -> `Respond to Webhook`).

## Build & Test

Requires Node.js `>=20.0.0`.

```bash
npm install
npm run typecheck
npm run build
npm test
```

`npm test` compiles the test suite and runs 10 `node:test` specs against a local mock Knock v1 HTTP server (covering all 12 operations, Phoenix/Plug query string serialization, `204 No Content` cancel handling, `page_info.after` auto-pagination, secret redaction, and example workflow validation).

## Local Install in Self-Hosted n8n

```bash
npm run build
npm pack
# Install the generated tarball into your n8n custom nodes directory (e.g. ~/.n8n/custom)
```

## License

MIT
