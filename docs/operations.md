# Running the workspace

Start at the repository root. The [quick start](../README.md) runs the API without Docker. Compose binds published ports to the loopback interface. Its example credentials are for disposable development data only.

## Configuration

[Environment settings](../apps/api/.env.example) are read when the process starts. To use a local file, copy the example to `apps/api/.env`, edit it and start the compiled application.

```sh
pnpm turbo run build --filter=api...
pnpm --filter api exec node --env-file=.env dist/main.js
```

| Variable                      | Default     | Effect                                                        |
| ----------------------------- | ----------- | ------------------------------------------------------------- |
| `PORT`                        | `3000`      | API listener. The Vite proxy and Helm probes expect port 3000 |
| `DATABASE_URL`                | unset       | Opens a PostgreSQL connection and enables a readiness query   |
| `LOG_LEVEL`                   | `info`      | Pino log level                                                |
| `DOCS_ENABLED`                | `false`     | Serves Swagger at `/docs` and OpenAPI at `/docs-json`         |
| `CONSOLE_ENABLED`             | `false`     | Serves the compiled React application at `/console/`          |
| `OTEL_TRACES_EXPORTER`        | unset       | Set to `otlp` to enable tracing                               |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | SDK default | gRPC collector endpoint                                       |
| `OTEL_SERVICE_NAME`           | `api`       | Service name for traces                                       |

The startup flags accept the strings `true` and `false`. Add new runtime variables to the corresponding task in [turbo.json](../turbo.json). Include variables that change build output in the task's `env` field so a changed value invalidates the cache.

## PostgreSQL

Use an isolated database for tests. The following commands start a local PostgreSQL instance and a Redis instance, apply compiled migrations and exercise the HTTP, outbox and worker adapters.

```sh
docker compose up -d --wait postgres redis
export DATABASE_URL=postgresql://local:local@127.0.0.1:55432/local
pnpm turbo run build --filter=api...
pnpm --filter api migration:run
TEST_DATABASE_URL="$DATABASE_URL" TEST_REDIS_URL=redis://127.0.0.1:56379 pnpm test:integration
```

The starter has no application tables. Add entities under `apps/api/src/<feature>/infrastructure/` using the suffix `.entity.ts`. Schema synchronization and startup migrations are disabled.

1. Rebuild the app and run `pnpm --filter api migration:generate src/migrations/ChangeName` against a development database at the previous schema version.
2. Review both directions of the generated migration. Rebuild to compile the new file.
3. Run `pnpm --filter api migration:run`, then `pnpm --filter api migration:check`. The latter checks for drift between entities and the updated database.
4. To test a rollback on disposable data, run `pnpm --filter api migration:revert`. Reapply the migration before continuing.

The CLI loads `dist/core/database.js`. Clean stale build output when renaming migrations. See the [outbox instructions](architecture.md#transactional-outbox) for event delivery across transaction boundaries.

## Optional services

Start just the service you need with `docker compose up -d <service>`. The API does not automatically connect to these services.

| Service  | Local endpoint                                            | Workspace            |
| -------- | --------------------------------------------------------- | -------------------- |
| `mongo`  | `mongodb://127.0.0.1:57017`                               | `@starter/documents` |
| `redis`  | `redis://127.0.0.1:56379`                                 | `@starter/queue`     |
| `rabbit` | AMQP on port 5672, [management](http://127.0.0.1:15672)   | `@starter/messaging` |
| `kafka`  | `localhost:9092`                                          | `@starter/messaging` |
| `jaeger` | gRPC on port 4317, [trace search](http://127.0.0.1:16686) | `@starter/telemetry` |

Add the adapter to the app that owns the connection, for example `pnpm --filter api add '@starter/queue@workspace:*'`. Create and close connections within that process. The development MongoDB instance is standalone. Transactions require a replica set or a sharded cluster and the same session on every operation.

To stop all local services, run `docker compose --profile '*' down`.

## Observability

```sh
docker compose up -d jaeger
OTEL_TRACES_EXPORTER=otlp OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317 pnpm turbo run dev --filter=api
```

Send traffic to `/health/ready` and inspect traces in Jaeger. Logs use ECS fields for service, request and trace identifiers. Avoid logging credentials, headers and request bodies. Field redaction covers specific keys and cannot sanitize arbitrary text.

| Route               | Expected behavior                                                  |
| ------------------- | ------------------------------------------------------------------ |
| `GET /health/live`  | HTTP 200 while the server is responding                            |
| `GET /health/ready` | HTTP 200 when configured dependencies are available, otherwise 503 |
| `GET /metrics`      | Prometheus process metrics and HTTP duration histogram             |

## Images and Helm

```sh
node scripts/images.mjs
docker build -f apps/api/Dockerfile -t api:local .
docker run --rm -p 127.0.0.1:3000:3000 -e CONSOLE_ENABLED=true api:local
```

Use a separate terminal for the Helm checks.

```sh
helm lint apps/api/.helm
helm template api apps/api/.helm --set migrate=true --set secretName=demo
```

GitHub Actions discovers applications under `apps/`. Each image tag uses the Turbo build hash, the Dockerfile and packaging inputs. Pin the image digest for reproducible deployments. The workflow tests the image on the runner. It has no publication or deployment step.

The chart takes `image`, `replicas` and an optional existing `secretName`. Enabling `migrate` adds a pre-install and pre-upgrade Job that uses the same image and reads `DATABASE_URL` from the Secret. Keep migrations compatible with the previous version while replicas roll over.

Before exposing a service, configure access control, TLS and network restrictions for management endpoints. This template does not implement authentication. Set resource limits for your workload, give production services separate credentials, and coordinate scheduled tasks across replicas.
