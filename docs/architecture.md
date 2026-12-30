# Architecture

The repository starts with one deployable application. The API owns its configuration, schema and process lifecycle. Keep a feature inside that process while it shares the API's data and release schedule. Create a second application when it needs an independent deployment or a different scaling policy.

## Follow a request

```mermaid
flowchart LR
  Browser["React status page"] -->|GET /health/ready| Web["NestJS API"]
  Web --> Health["Readiness probes"]
  Health -. optional .-> DB[(PostgreSQL)]
  Web --> Context["Request ID"]
  Context --> Logs["Structured logs"]
  Web --> Metrics["Prometheus metrics"]
```

1. [main.ts](../apps/api/src/main.ts) loads instrumentation before NestJS so OpenTelemetry can observe modules as Node loads them. It installs shutdown handlers for the server and trace exporter.
2. [bootstrap.ts](../apps/api/src/bootstrap.ts) validates configuration and assembles the HTTP server. [AppModule](../apps/api/src/app.module.ts) registers the feature, CQRS, scheduling and optional storage.
3. [Request scope](../libs/request-scope/src/index.ts) validates the incoming correlation ID or issues a UUID. The logger reads it from the asynchronous execution context. For a timer, job or consumer, wrap the handler in `withRequest(action, requestId)`.
4. The [web library](../libs/web/src/index.ts) provides DTO validation, JSON errors, probe endpoints and latency metrics. A failing readiness probe returns 503. Liveness stays available so a dependency outage can be distinguished from a dead process.

## Add a feature

Start by renaming `apps/api/src/feature` and replacing `FeatureModule` in its entry point and in `app.module.ts`. For a second feature create a sibling directory and register its module. Each feature has one public entry point and four internal layers.

| Path              | Responsibilities                                             | Allowed local dependencies             |
| ----------------- | ------------------------------------------------------------ | -------------------------------------- |
| `domain/`         | Values, invariants and domain errors                         | Domain only                            |
| `application/`    | Commands, queries, handlers and abstract ports               | Domain and application                 |
| `api/`            | Controllers, DTOs and transport mapping                      | Application and API                    |
| `infrastructure/` | Repositories, network clients, entities and mappers          | Application, domain and infrastructure |
| `public-api.ts`   | Bind providers and export a small interface to other modules | All four layers                        |

Define a port as an abstract class in `application/ports/`. The class doubles as a NestJS injection token. Implement that port in `infrastructure/` and register the binding in the module's `providers` array.

```ts
{ provide: Port, useClass: Adapter }
```

Replace both identifiers with your own classes. Register command and query handlers as providers. Put controllers in `controllers`. A neighbouring module can import the module class through `public-api.ts` and inject only providers that the module exports. The [ESLint configuration](../tooling/lint/index.cjs) checks imports, and [boundary tests](../scripts/layers.test.mjs) exercise allowed and forbidden cases.

The optional `@starter/kernel` library exports `ValueObject`, `DomainError` and result types from neverthrow. Install it in the consuming workspace with `pnpm --filter api add '@starter/kernel@workspace:*'`. Keep HTTP status codes, broker clients and ORM entities outside the domain.

## Share a contract

Use [libs/protocol](../libs/protocol/src/index.ts) for data that crosses process boundaries. Import types with `import type`. Validate untrusted data at runtime because TypeScript types disappear during compilation. Prefer additive changes to shared payloads. Version incompatible changes and keep both readers available until consumers have migrated.

Use `workspace:*` for a local package. Put shared dependency versions in the catalog in `pnpm-workspace.yaml` and reference them with `catalog:` in package manifests. Run `pnpm install` and commit the lockfile with any manifest change. Turbo follows these declarations to order builds.

## Choose a delivery mechanism

- For an outgoing GET, create one `createReader()` from `@starter/rest` per upstream. The reader forwards the request ID, bounds each attempt, retries network and server failures, and uses a circuit breaker. Read or cancel the returned body. Authenticate the destination and restrict user-controlled URLs before calling it.
- For a background job, use `openQueue` and `startWorker` from `@starter/queue`. The `job(payload)` helper captures the current request ID. Close both handles when the owning process stops.
- For integration events, create an envelope with `event(type, payload)` from `@starter/messaging`. Choose `rabbit(url, exchange)` or `kafka(brokers, topic)`. Provision routes, queues or topics and a separate dead-letter destination before publishing. The application supplies the subscription and validates each incoming envelope.

### Transactional outbox

When a database change must also emit an event, use the helpers in [adapters/relational](../adapters/relational/src/outbox.ts). The SQL adapter depends only on the publisher's `publish` method. Transport selection stays in the application.

1. Copy the SQL in `createOutbox` into a versioned migration and add its rollback. Apply the migration before starting the worker.
2. Within one TypeORM transaction, use the same manager for the state change and `enqueue(manager, envelope)`. Throw on failure to roll back. Returning an error result is still a successful callback to TypeORM.
3. In a separate worker call `flushOne(source, publisher)`. A locked row is skipped by competing workers. The worker holds its row lock until publication finishes, so set a network deadline and back off on failure or an empty queue.
4. Deduplicate by envelope ID. A crash after publication but before commit can deliver a message twice. For RabbitMQ, publisher confirms alone do not guarantee that a queue matched the routing key.
5. Call `consume(message, handler, deadLetters)` from your subscription. Acknowledge only after the call completes. A failed dead-letter write must leave the original message available for retry.

The [database test](../adapters/relational/test/outbox.integration.ts) exercises rollback, failed publication and a successful retry using a temporary table.

## Add a second process

The following example assumes the API still contains only its starter files. Run it at the repository root with a clean checkout. For a customized API, start from the original template revision to avoid copying feature code.

```sh
mkdir -p apps/second
git archive HEAD:apps/api | tar -xf - -C apps/second
```

1. Set the package name in `apps/second/package.json` and the chart name in `.helm/Chart.yaml` to `second`. Use the same lowercase directory name. Set the default image to `second:local`.
2. Update both Dockerfile filters. Keep the trailing `...` on the build filter so Turbo includes dependencies.
3. Replace the service name in `src/bootstrap.ts` and `src/instrument.ts`. Give the process a separate database. Use an independent port when both servers run locally.
4. Run `pnpm install`, `pnpm check` and `node scripts/images.mjs`. Verify that the matrix includes both applications.
5. Start the new service with `PORT=3001 pnpm turbo run dev --filter=second`. Adapt the container smoke test if the new process does not serve the standard probes or status page.

See the [operations guide](operations.md) for environment variables, migrations and image settings.
