# vortex-regress-java-springboot-react-mui-sqlserver-r18

A web application with a Spring Boot backend and a React frontend, created by Vortex from the Java
Spring Boot, React and MUI stack template.

| Folder      | What it is                                                                                                       | Toolchain               |
| ----------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `backend/`  | The API: Spring Boot on Java 25, Spring Data JPA with Hibernate, Spring Security as an OAuth 2.0 resource server | Maven, through `./mvnw` |
| `frontend/` | The browser app: React, MUI, React Router and TanStack Query, built by Vite                                      | npm                     |
| root        | The end-to-end and acceptance tests (Playwright), the repository's own scripts, the Dockerfile and CI            | npm                     |

Every version is declared once, in `stack.versions.yaml`. `node .vortex/check-versions.mjs` fails
when a file disagrees, and when a dependency pins a version that file does not list.

## Run it

```sh
npm ci && (cd frontend && npm ci) && (cd backend && ./mvnw -B -q dependency:go-offline)
npm start            # backend on :8080 (throwaway database), frontend on :5173
```

Open http://localhost:5173. `GET /api/users/1` reads the first user through the database.

## The database

The `database` option in `stack.versions.yaml` names it: PostgreSQL 16 or SQL Server 2022.

**Hibernate owns the schema; there is no migration tool.** The entities under
`backend/src/main/java` are the schema's source:

- The **throwaway** profile (tests, `start`, the preview, the end-to-end tests) has Hibernate create
  the tables, then loads `db/objects.sql` (views, procedures, triggers: what Hibernate cannot make)
  and `db/seed.sql` with Spring's script runner. Statements in both are separated by a line holding
  `GO`, and a failed statement stops the start.
- With **no profile** the database is **kept**: Hibernate only validates it, and the application
  refuses to start when a table or column it maps is missing. It never creates or changes anything.
  Change a kept database with your own release scripts, starting from
  `backend/src/main/resources/db/schema.sql`.
- `schema.sql` is what Hibernate generates from the entities. `SchemaTest` fails when it is out of
  date: after changing an entity run `cd backend && REGENERATE_SCHEMA=1 ./mvnw test -Dtest=SchemaTest`
  and commit the file with the change.

The PostgreSQL option's tests start a real PostgreSQL 16 in the test process (embedded-postgres),
with no Docker.

The SQL Server option's tests, `start` and the end-to-end tests use the database Vortex gives each
workspace and CI job, named by `DATABASE_URL`, `DATABASE_USER` and `DATABASE_PASSWORD`; on your own
machine, set them to a database of yours. Many processes share that one database: each
application context works in a schema of its own (`t_` and 16 hexadecimal digits), dropped when the
context closes, and a schema whose process stopped without closing it is dropped at the next start.
So in `db/objects.sql` and `db/seed.sql` qualify every name with `{schema}`, which is replaced by the
context's schema (`CREATE VIEW {schema}.app_user_name ...`).

## Test

| Command                                                  | Runs                                                                                         |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `cd backend && ./mvnw test`                              | JUnit 6: unit tests, `@WebMvcTest` slices, and the whole application on a throwaway database |
| `cd frontend && npm test`                                | Vitest with React Testing Library, in jsdom                                                  |
| `npm run test:e2e`                                       | Playwright against the whole application (ports 8180 and 5180)                               |
| `npm run test:acceptance`, `npm run test:acceptance:e2e` | The locked acceptance suite (`tests/acceptance/`)                                            |
| `npm test`                                               | The repository's own scripts' tests                                                          |

Mutation testing: PIT in the backend (`./mvnw test-compile org.pitest:pitest-maven:mutationCoverage`,
report `backend/target/pit-reports/mutations.xml`) and Stryker in the frontend (`npx stryker run`,
report `frontend/reports/mutation/mutation.json`).

### Stryker and TypeScript 7

`frontend/stryker.config.json` sets `"checkers": []` and points `tsconfigFile` at a file that does
not exist, on purpose. TypeScript 7 has no JavaScript API, and Stryker's tsconfig rewrite and its
TypeScript checker both call it (`ts.parseConfigFileTextToJson is not a function`). With both off,
Stryker mutates the source and Vitest runs the tests, which is all a score needs. JSON holds no
comment, so the reason is here.

## Security

Users sign in with an OpenID Connect provider; Microsoft Entra ID is the preset. The frontend signs
in with `oidc-client-ts` and `react-oidc-context` (authorization code with PKCE, a public client),
reading its settings from the backend at `GET /api/auth-config`. The backend is an OAuth 2.0
resource server. Its settings, each an environment variable:

| Variable           | What it is                                                                                                                                                                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `OIDC_ISSUER_URI`  | The provider's issuer, as the browser reaches it. For Entra ID: `https://login.microsoftonline.com/<tenant id>/v2.0`                                                                                                                                                     |
| `OIDC_AUDIENCE`    | The audience the API's tokens are issued for; required with an issuer. For Entra ID: the client id                                                                                                                                                                       |
| `OIDC_CLIENT_ID`   | What the frontend signs in as; required with an issuer. For Entra ID: the app registration's client id                                                                                                                                                                   |
| `OIDC_SCOPE`       | The scopes it asks for (default `openid profile`). For Entra ID it must also name the API's scope, `api://<client id>/access_as_user`: without it the access token is for Microsoft Graph, and the backend answers every call that carries it 401, public paths included |
| `OIDC_ROLES_CLAIM` | The claim the roles arrive in (default `roles`)                                                                                                                                                                                                                          |
| `OIDC_JWK_SET_URI` | Where the backend fetches the provider's keys, when it reaches the provider at another address                                                                                                                                                                           |

For Entra ID, the app registration needs a single-page application redirect URI at the app's
address, an exposed scope `access_as_user`, app roles, and `requestedAccessTokenVersion: 2` in its
manifest, so the access token's issuer is the v2.0 one.

A session lasts as long as the access token (about an hour on Entra ID). Then the app forgets it
and offers Sign in again, which the provider's own session usually answers without a password.
The app does not renew tokens in a hidden frame: the backend sends `X-Frame-Options: DENY`.
Sign out forgets the session in this app only: the provider's own session stays, so on a shared
computer sign out at the provider too.

With an issuer set, every API request but the public paths needs a bearer token the provider
issued for that audience; a role in the token becomes `ROLE_<role>` for `@PreAuthorize`. With no issuer every token is refused and only the
public paths answer: `/api/hello`, `/api/auth-config`, the health endpoints, the OpenAPI contract
(`/v3/api-docs`, `/swagger-ui.html`) and, in this sample only, `GET /api/users/{id}`. Protect that
one before it serves real data (`backend/.../config/SecurityConfig.java`).

The backend checks the token's signature, issuer, expiry and audience, not its type. On Entra ID an
ID token and an access token share the audience (the client id), so either is accepted. A project
that must tell them apart also checks the access token's `scp` claim in `SecurityConfig`.

## Build and ship

`docker build .` makes the production image: the jar, serving the built frontend. CI
(`.github/workflows/ci.yml`) builds it on every run and never pushes it.

Run the image with a kept database (`DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`) and the
sign-in settings above. `compose.yaml` runs it on a laptop with a database of its own, on the throwaway
profile.
