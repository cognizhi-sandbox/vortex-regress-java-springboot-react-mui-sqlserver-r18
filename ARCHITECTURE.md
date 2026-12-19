# Architecture

## Layers

| Layer                    | Here                                                                                                                                                                                                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language and runtime     | Java 25 (Amazon Corretto), TypeScript 7 on Node.js 22                                                                                                                                                                                         |
| Frontend framework       | React 19 with React Router, TanStack Query, React Hook Form and Zod                                                                                                                                                                           |
| UI components            | MUI, MUI X Data Grid and Charts                                                                                                                                                                                                               |
| Backend framework        | Spring Boot 4 (Spring MVC, embedded Tomcat), Jakarta Bean Validation (Hibernate Validator)                                                                                                                                                    |
| Data access              | Spring Data JPA with Hibernate ORM and HikariCP                                                                                                                                                                                               |
| Database                 | PostgreSQL 16 or SQL Server 2022 (the `database` option)                                                                                                                                                                                      |
| Identity and security    | Sign-in with an OpenID Connect provider (Microsoft Entra ID preset): oidc-client-ts and react-oidc-context in the browser (authorization code with PKCE), Spring Security as an OAuth 2.0 resource server checking issuer, audience and roles |
| Integration and services | REST and JSON; the OpenAPI 3.1 contract from springdoc-openapi; Spring's RestClient for outside services                                                                                                                                      |
| Build and packaging      | Maven (wrapper), npm, Vite, Oxlint, a Docker image                                                                                                                                                                                            |
| Testing                  | JUnit, Mockito, Spring Boot Test, WireMock, Vitest, Testing Library, Playwright, PIT, Stryker                                                                                                                                                 |
| Hosting and delivery     | GitHub Actions; the image runs wherever a container runs                                                                                                                                                                                      |
| Observability            | Spring Boot Actuator, Micrometer with its Prometheus registry, JSON logs (Logback, Elastic Common Schema)                                                                                                                                     |

## Data flow

The browser loads the frontend. In development Vite serves it and sends `/api` to the backend; in
production the backend's jar serves the built files itself, and a client route falls back to
`index.html` (`SpaController`). The frontend calls the REST API under `/api`; a controller reads
through a Spring Data repository, Hibernate maps the rows, and the controller answers a record.
A controller checks what it is sent with Jakarta Bean Validation: `@Valid` on a request body,
a constraint such as `@Size` on a parameter (`HelloController`); a value that breaks one is
answered 400 before the method runs.

Sign-in: at start the frontend reads `GET /api/auth-config` (public) for the provider, its client id
and scope, so one build serves every environment. The user signs in at the provider (authorization
code with PKCE; the browser holds no secret), and every API call goes through `apiFetch` in
`frontend/src/lib/api.ts`, which adds the access token. The backend accepts a token signed by the
provider's keys, from its issuer and for its audience, and turns the roles claim into
`ROLE_<role>` authorities, which `@PreAuthorize("hasRole('Admin')")` checks (`MeController`).

Outside services: a client per interface with Spring's `RestClient`, its address a setting that
reads `VORTEX_INTERFACE_URL_<KEY>` first (`ExampleServiceClient`). Where Vortex runs the product it
gives that address: a stub following the contract in a preview, the live system through a gateway
that holds the key in staging.

## Deployment

One image (`Dockerfile`): the frontend built by Node.js, the jar built by Maven, run on the Corretto
runtime as user 1001. It needs a kept database (`DATABASE_URL`, `DATABASE_USER`,
`DATABASE_PASSWORD`, and `DATABASE_SCHEMA` when not the default) and the sign-in settings
(`OIDC_ISSUER_URI`, `OIDC_AUDIENCE`, `OIDC_CLIENT_ID`, `OIDC_SCOPE`; `OIDC_JWK_SET_URI` when the
backend reaches the provider at another address than the browser). Health is
`/actuator/health/liveness` and `/actuator/health/readiness`. A meter registered with Micrometer
(a `Counter` from the `MeterRegistry`, as `HelloController` counts `app.greetings`) is read at
`/actuator/metrics/<name>`, and every meter in Prometheus's format at `/actuator/prometheus`, with
a token: count something there rather than in an endpoint of your own. Every log line written while a request is
served carries its `trace.id` (`TraceIdFilter`: the caller's `traceparent` trace id, else a new
one, answered in `X-Trace-Id`). The image serves the built frontend; a path under `assets/` or with
a dot is a file, any other path not under `/api`, `/actuator` or `/v3` loads the page
(`SpaController`).
