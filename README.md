# TypeScript monorepo template

Run a NestJS API with a React status page, then add a database, a worker or another service when you need one. The API starts with an empty feature module. A fresh checkout needs only Node.js 24 and pnpm.

[Architecture](docs/architecture.md) · [Local services and deployment](docs/operations.md) · [Example configuration](apps/api/.env.example)

## Run the API

Select **Use this template** on GitHub, clone your new repository and open its root directory. With Node.js 24 installed, run the following commands.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm turbo run dev --filter=api
```

In another terminal, send a request with a correlation ID. The response includes the same ID in its headers.

```sh
curl -i -H 'x-request-id: first-run' http://localhost:3000/health/ready
```

You should see HTTP 200 and `{"status":"ok"}`. Stop the API before trying either development mode below.

| Goal                                                | Command                                                                  | Open                                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Edit the UI with live reload                        | `pnpm dev`                                                               | [Vite](http://localhost:5173/console/)                                           |
| Serve the compiled UI and API docs from one process | `CONSOLE_ENABLED=true DOCS_ENABLED=true pnpm turbo run dev --filter=api` | [Status](http://localhost:3000/console/) · [Swagger](http://localhost:3000/docs) |

## Find your starting point

| Directory              | What belongs here                                                 |
| ---------------------- | ----------------------------------------------------------------- |
| [apps/api](apps/api)   | NestJS composition, configuration, migrations and feature modules |
| [libs](libs)           | Shared types, request context, HTTP conventions and telemetry     |
| [adapters](adapters)   | PostgreSQL, MongoDB, HTTP clients, Redis jobs and message brokers |
| [ui/status](ui/status) | React, Vite and TanStack Query for the readiness page             |
| [tooling](tooling)     | TypeScript presets, ESLint boundary rules and Jest configuration  |

Every workspace uses `workspace:*` for local imports. External dependency versions live in the [pnpm catalog](pnpm-workspace.yaml). Turborepo builds dependencies first and caches the result.

## Verify a change

```sh
pnpm check                         # format, lint, types, unit tests and build
pnpm test:integration              # run HTTP checks without external services
pnpm turbo run test --filter=api   # run one workspace's tests
pnpm turbo run build --filter=api...
```

Set `TEST_DATABASE_URL` and `TEST_REDIS_URL` to include the [database and queue checks](docs/operations.md#postgresql). GitHub Actions runs both suites, renders the Helm chart and starts each built image to verify readiness and the status page.

## Build your first feature

Start in [apps/api/src/feature](apps/api/src/feature). The [module guide](docs/architecture.md#add-a-feature) walks through the dependency rules and how to register a port. The [operations guide](docs/operations.md) covers migrations, optional services, observability and production settings.
