import { createSign, generateKeyPairSync, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

const ISSUER = "http://localhost:9181";
const HOLIDAYS_PORT = 9182;
const b64 = (v: Buffer | string) => Buffer.from(v).toString("base64url");

export type Identity = { sub: string; roles: string[]; country?: string };

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", use: "sig", alg: "RS256" };

function sign(claims: Record<string, unknown>) {
  const head = b64(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "k1" }));
  const body = b64(JSON.stringify(claims));
  const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(privateKey);
  return `${head}.${body}.${b64(sig)}`;
}

/** A signed access token for the identity, as the stand-in provider would issue it. */
export function mint(who: Identity): string {
  const now = Math.floor(Date.now() / 1000);
  return sign({
    iss: ISSUER,
    aud: "acceptance",
    sub: who.sub,
    iat: now,
    exp: now + 3600,
    roles: who.roles,
    ...(who.country ? { country: who.country } : {}),
  });
}

/** Who the stand-in provider signs in next, for browser tests. */
export const browserIdentity: { current: Identity } = {
  current: { sub: "unset", roles: ["Reader"] },
};

const json = (res: ServerResponse, body: unknown, status = 200) => {
  res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*" });
  res.end(JSON.stringify(body));
};
const readBody = (req: IncomingMessage) =>
  new Promise<string>((ok) => {
    let s = "";
    req.on("data", (c) => (s += String(c)));
    req.on("end", () => ok(s));
  });

export async function startProvider(): Promise<Server> {
  const nonces = new Map<string, string>();
  const server = createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? "/", ISSUER);
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
        });
        res.end();
      } else if (url.pathname === "/.well-known/openid-configuration") {
        json(res, {
          issuer: ISSUER,
          authorization_endpoint: `${ISSUER}/authorize`,
          token_endpoint: `${ISSUER}/token`,
          jwks_uri: `${ISSUER}/keys`,
          end_session_endpoint: `${ISSUER}/logout`,
          response_types_supported: ["code"],
          subject_types_supported: ["public"],
          id_token_signing_alg_values_supported: ["RS256"],
        });
      } else if (url.pathname === "/keys") {
        json(res, { keys: [jwk] });
      } else if (url.pathname === "/authorize") {
        const code = randomUUID();
        nonces.set(code, url.searchParams.get("nonce") ?? "");
        const back = new URL(url.searchParams.get("redirect_uri") ?? "/");
        back.searchParams.set("code", code);
        back.searchParams.set("state", url.searchParams.get("state") ?? "");
        res.writeHead(302, { location: back.toString() });
        res.end();
      } else if (url.pathname === "/token") {
        const form = new URLSearchParams(await readBody(req));
        const who = browserIdentity.current;
        const now = Math.floor(Date.now() / 1000);
        const common = {
          iss: ISSUER,
          aud: "acceptance",
          sub: who.sub,
          iat: now,
          exp: now + 3600,
          roles: who.roles,
          ...(who.country ? { country: who.country } : {}),
        };
        json(res, {
          token_type: "Bearer",
          expires_in: 3600,
          scope: "openid",
          access_token: sign(common),
          id_token: sign({ ...common, nonce: nonces.get(form.get("code") ?? "") ?? "" }),
        });
      } else {
        res.writeHead(404);
        res.end();
      }
    })();
  });
  await new Promise<void>((ok) => server.listen(9181, ok));
  return server;
}

/** The Holidays service stand-in: records each request path and answers per `holidays.mode`. */
export const holidays = {
  mode: "ok" as "ok" | "error",
  date: "2026-05-05",
  name: "Acceptance Holiday",
  requests: [] as string[],
};

export async function startHolidays(): Promise<Server> {
  const server = createServer((req, res) => {
    const path = new URL(req.url ?? "/", "http://localhost").pathname;
    holidays.requests.push(path);
    if (holidays.mode === "error") {
      json(res, { error: "unavailable" }, 500);
      return;
    }
    const year = /\/PublicHolidays\/(\d{4})\//.exec(path)?.[1] ?? "2026";
    const country = path.split("/").pop() ?? "";
    const date = holidays.date.replace(/^\d{4}/, year);
    json(res, [
      {
        date,
        localName: holidays.name,
        name: holidays.name,
        countryCode: country,
        fixed: false,
        global: true,
        counties: null,
        launchYear: null,
        types: ["Public"],
      },
    ]);
  });
  await new Promise<void>((ok) => server.listen(HOLIDAYS_PORT, ok));
  return server;
}

export async function stop(server: Server): Promise<void> {
  server.closeAllConnections();
  await new Promise<void>((ok) => server.close(() => ok()));
}
