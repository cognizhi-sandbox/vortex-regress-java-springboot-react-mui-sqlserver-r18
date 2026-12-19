# Acceptance tests

The locked acceptance suite: written from the approved test cases before the product code, and
red until Build makes it pass. Vortex's Test Author writes it and locks it; never edit a locked
test to make it pass.

- API specs: `tests/acceptance/<capability>/api/*.spec.ts`, Playwright's `request` fixture
  against the running application, no browser. `npm run test:acceptance` runs them.
- Browser specs: `tests/acceptance/<capability>/e2e/*.spec.ts`, run by
  `npm run test:acceptance:e2e`.

Both start the application with `scripts/start.sh` on ports of their own (8181 and 5181). The
end-to-end tests (`playwright.config.ts`) and the root's Vitest run leave this folder out.
CODEOWNERS names an owner for it.

What a spec can rely on, with no change to a runner configuration (`playwright.acceptance.config.ts`,
`frontend/vite.config.ts`), which would make the ticket's test runs wait for a person:

- The application runs with the `acceptance` profile. The project's own
  `backend/src/test/resources/application-acceptance.properties` points the identity provider at
  a stand-in on `http://localhost:9181` and each outside service at a stand-in on 9182 to 9189.
  The spec starts the stand-in; a new outside service gets its setting in that file. The
  provider stand-in a spec starts must serve `/.well-known/openid-configuration` (issuer
  `http://localhost:9181`) and its keys, and sign tokens with the audience `acceptance` and the
  roles in the `roles` claim; a browser spec that signs in also needs its `/authorize` and
  `/token`.
- `process.env.ACCEPTANCE_BACKEND_LOG` names the file the backend's console log is written to, for
  a spec that checks a log line.
- The API is at `/api/` and health and metrics at `/actuator/`, both at the frontend's address.
