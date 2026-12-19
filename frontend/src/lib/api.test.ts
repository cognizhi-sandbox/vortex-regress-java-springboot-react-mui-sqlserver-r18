import { User as OidcUser } from "oidc-client-ts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import {
  accessToken,
  ApiError,
  apiFetch,
  apiUrl,
  fetchMe,
  fetchUser,
  loadAuthConfig,
  retryUnlessRefused,
} from "./api";

const ON = {
  enabled: true,
  authority: "https://idp.example/tenant",
  clientId: "client-1",
  scope: "openid",
};
const KEY = `oidc.user:${ON.authority}:${ON.clientId}`;

function storeUser(token: string, expiresInSeconds: number, key = KEY) {
  const user = new OidcUser({
    access_token: token,
    token_type: "Bearer",
    profile: { sub: "u", iss: ON.authority, aud: ON.clientId, exp: 0, iat: 0 },
    expires_at: Math.floor(Date.now() / 1000) + expiresInSeconds,
  });
  sessionStorage.setItem(key, user.toStorageString());
}

async function signInOn() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(ON)),
  );
  await loadAuthConfig();
}

async function signInOff() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ enabled: false, authority: "", clientId: "", scope: "" })),
  );
  await loadAuthConfig();
}

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("apiUrl", () => {
  it("puts the API path under the app's base path", () => {
    expect(apiUrl("/users/1")).toBe("/api/users/1");
    expect(apiUrl("hello")).toBe("/api/hello");
  });
});

describe("loadAuthConfig", () => {
  it("reads the provider settings from the backend", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => Response.json(ON));
    vi.stubGlobal("fetch", fetchMock);
    await expect(loadAuthConfig()).resolves.toEqual(ON);
    expect(fetchMock).toHaveBeenCalledWith("/api/auth-config");
  });

  it("names the status when the backend refuses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 503 })),
    );
    await expect(loadAuthConfig()).rejects.toThrow(
      "The sign-in settings could not be read (HTTP 503).",
    );
  });
});

describe("accessToken and apiFetch", () => {
  it("send the signed-in user's token", async () => {
    await signInOn();
    storeUser("token-1", 600);
    expect(accessToken()).toBe("token-1");
    const fetchMock = vi.fn<typeof fetch>(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    await apiFetch("me", { headers: { Accept: "application/json" } });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    const headers = new Headers(init?.headers);
    expect(url).toBe("/api/me");
    expect(headers.get("Authorization")).toBe("Bearer token-1");
    expect(headers.get("Accept")).toBe("application/json");
  });

  it("send no token when nobody is signed in", async () => {
    await signInOn();
    expect(accessToken()).toBeNull();
    const fetchMock = vi.fn<typeof fetch>(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    await apiFetch("me");
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).has("Authorization")).toBe(false);
  });

  it("send no expired token", async () => {
    await signInOn();
    storeUser("token-old", -60);
    expect(accessToken()).toBeNull();
  });

  it("send no token with no provider", async () => {
    await signInOff();
    storeUser("token-1", 600);
    // Where a user would be kept with sign-in off: still no token.
    storeUser("token-2", 600, "oidc.user::");
    expect(accessToken()).toBeNull();
  });
});

describe("fetchUser", () => {
  it("reads one user", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ id: 1, name: "Ada", email: "ada@example.com" })),
    );
    await expect(fetchUser(1)).resolves.toEqual({ id: 1, name: "Ada", email: "ada@example.com" });
  });

  it("names the status when the backend refuses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 404 })),
    );
    await expect(fetchUser(9)).rejects.toThrow("HTTP 404");
  });

  it("refuses an answer of the wrong shape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ id: "1" })),
    );
    await expect(fetchUser(1)).rejects.toBeInstanceOf(ZodError);
  });
});

describe("fetchMe", () => {
  it("reads the signed-in user and their roles", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ subject: "u", name: "Ada", roles: ["Admin"] })),
    );
    await expect(fetchMe()).resolves.toEqual({ subject: "u", name: "Ada", roles: ["Admin"] });
  });

  it("names the status when the backend refuses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 401 })),
    );
    await expect(fetchMe()).rejects.toThrow("Your account could not be read (HTTP 401).");
  });
});

describe("retryUnlessRefused", () => {
  it("does not retry a refusal", () => {
    expect(retryUnlessRefused(0, new ApiError("no", 401))).toBe(false);
    expect(retryUnlessRefused(0, new ApiError("no", 403))).toBe(false);
  });

  it("retries anything else up to three times", () => {
    expect(retryUnlessRefused(0, new ApiError("down", 503))).toBe(true);
    expect(retryUnlessRefused(2, new Error("network"))).toBe(true);
    expect(retryUnlessRefused(3, new Error("network"))).toBe(false);
  });

  it("carries the status on a refused call", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 403 })),
    );
    await expect(fetchMe()).rejects.toMatchObject({ status: 403 });
  });
});
