# Agent Guide

`CLAUDE.md` and `GEMINI.md` are symlinks to this file — one authored manual, whatever harness is
reading it.

**Vortex composes four of the sections below straight into every agent's prompt**: `## Build & run`,
`## Test & validate`, `## Conventions` and `## Gotchas`. Everything else is named in the prompt and
read from the file on demand.

Commands are NOT listed here. They are declared once, machine-readably, in `.vortex/config.yaml`
under `commands:`, and reach every agent as a resolved table under `## Project commands`. One
service's command is the extra `<service>:<slot>` (`backend:test-unit`, `frontend:check-lint`),
run from that service's folder.

## Docs

- [README.md](./README.md) — the services, the database rules, the tests, security
- [ARCHITECTURE.md](./ARCHITECTURE.md) — layers, data flow, deployment
- [DESIGN.md](./DESIGN.md) — the MUI theme and its tokens
- [PRODUCT.md](./PRODUCT.md) — what this is; replace for a real product

## Build & run

Two services. `backend/` is Spring Boot on Java 25, built by Maven through `./mvnw` (never a
system `mvn`). `frontend/` is Vite, React and MUI on Node.js and npm. The root holds Playwright,
the repository's scripts, the Dockerfile and CI.

`start` runs `scripts/start.sh`: the backend on **:8080** on a throwaway database
(`./mvnw spring-boot:test-run`), then Vite on **:5173**, which sends `/api` to the backend. The
end-to-end tests use **:8180/:5180** and the acceptance suite **:8181/:5181**.

Install with `npm ci`, never `npm install`, unless you are changing a dependency on purpose.

## Test & validate

Run the `verify-full` slot before finishing a change. `verify` alone is the browser-free core gate:
the right fallback **only** when Chromium is genuinely missing. Do not retry E2E, and do not try to
install a browser.

| You changed...                    | Add...                                                                                                         | Copy from                                   |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| A Java class with no Spring in it | JUnit test beside it in `backend/src/test/java`                                                                | `web/GreetingTest.java`                     |
| A controller                      | `@WebMvcTest` slice, repository mocked with `@MockitoBean`                                                     | `user/UserControllerTest.java`              |
| What a role may do                | `@WebMvcTest` with tokens from the stand-in provider `TestIssuer`, one class per role named `<Role>SignInTest` | `config/TokenCheckTest.java`                |
| A client of an outside service    | JUnit test against WireMock                                                                                    | `integration/ExampleServiceClientTest.java` |
| An entity, a repository, a query  | `@SpringBootTest` with `@ActiveProfiles("throwaway")` and `@Import(TestDatabase.class)`                        | `user/UserRepositoryTest.java`              |
| A frontend function               | Vitest test, `<name>.test.ts`                                                                                  | `frontend/src/lib/api.test.ts`              |
| A component or page               | Vitest and Testing Library, `<name>.test.tsx`                                                                  | `frontend/src/pages/HomePage.test.tsx`      |
| A flow across pages or services   | Playwright spec in `e2e/`                                                                                      | `e2e/home.spec.ts`                          |

**The acceptance suite** lives in `tests/acceptance/<capability>/`: API specs under `api/`, browser
specs under `e2e/`, all `*.spec.ts`. `npm run test:acceptance` and `npm run test:acceptance:e2e` run
it. Never edit a locked test.

A spec you have not executed is not a test. Never commit a test you have not run.

## Conventions

- **Layers in the backend**: a controller (`@RestController`) calls a repository or a service and
  answers a record (`UserView`), never an entity. Entities are in the feature's package
  (`com.example.app.user`), with their repository and controller.
- **The schema is the entities.** Change an entity, then run the `regenerate-schema` extra and
  commit `backend/src/main/resources/db/schema.sql` with it, or `SchemaTest` fails. Views,
  procedures and triggers go in `db/objects.sql`; rows a fresh database needs in `db/seed.sql`.
  Separate statements in both with a line holding `GO`. On SQL Server, qualify every name in them
  with `{schema}` (README.md, "The database").
- **Never let the application change a kept database.** `spring.jpa.hibernate.ddl-auto` stays
  `validate` outside the throwaway profile.
- **MUI for every component**, styled through the theme. Colours, type and shape come from
  `design/tokens.mui.json` via `frontend/src/theme.ts`; never write a colour in a component.
- **API calls from the frontend** go through `apiFetch()` in `frontend/src/lib/api.ts`, which adds
  the signed-in user's access token and the app's base path, and are parsed with a Zod schema.
  Never call `fetch` anywhere else, since the backend would answer 401 with no token;
  `stack-components.test.ts` fails on a direct `fetch(` call in another file. Server state is TanStack Query.
- **Sign-in**: a page that needs a signed-in user wraps its content in `RequireSignIn`; the
  backend checks each role with `@PreAuthorize("hasRole('<Role>')")`, and the roles are the ones
  the sign-in record names. Never read a role from the browser to decide what the API allows.
- **Outside services**: one client per interface with Spring's `RestClient`, its address a setting
  reading `VORTEX_INTERFACE_URL_<KEY>` first (`integration/ExampleServiceClient.java`). Never put
  an outside system's key in the application: where Vortex runs it, the gateway adds the key.
- **Metrics**: count business events with a Micrometer `Counter` (`HelloController`); they appear
  at `/actuator/prometheus`.
- **TypeScript is strict.** No `any` without a justification comment on the line above it.
- **A new dependency** goes in `stack.versions.yaml` in the same change, with its exact version.
- **Mirror the nearest existing file** before writing a class, a page or a test.

## Gotchas

- `check-versions` reads Spring Boot's BOMs from the local Maven repository: run `install` first.
- A backend test that needs the database imports `TestDatabase` and runs the throwaway profile.
  Without them it reads `DATABASE_URL`, which is empty in a test.
- TypeScript 7 has no JavaScript API: Stryker runs with its checkers off (README.md).
- The backend has no formatter or linter; the Java compiler and the tests are its checks.
- Vortex counts a test as a role's sign-in test when its file, class or name holds `SignIn` (or
  "sign in") and the role's name. Name each role's test that way (`AdminSignInTest`), and keep both
  words out of every other test's names, or it is counted for a role it does not check.
- The project's own versions are pinned exactly. Change one only through `stack.versions.yaml` and
  `check-versions`.
