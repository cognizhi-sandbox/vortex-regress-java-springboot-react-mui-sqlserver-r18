import { User as OidcUser } from "oidc-client-ts";
import { z } from "zod";

/**
 * Every call to the backend goes through `apiFetch`, which adds the signed-in user's access token.
 * `src/stack-components.test.ts` fails when another file calls `fetch` itself, since such a call
 * would reach a protected API path with no token.
 */

/** What the frontend signs in with, as the backend's public GET /api/auth-config answers. */
export const authConfigSchema = z.object({
  enabled: z.boolean(),
  authority: z.string(),
  clientId: z.string(),
  scope: z.string(),
});
export type AuthConfig = z.infer<typeof authConfigSchema>;

export const SIGN_IN_OFF: AuthConfig = { enabled: false, authority: "", clientId: "", scope: "" };

let signIn: AuthConfig = SIGN_IN_OFF;

/** A user as the backend's GET /api/users/{id} answers. */
export const userSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string(),
});
export type User = z.infer<typeof userSchema>;

/** The signed-in user as the backend's GET /api/me answers. */
export const meSchema = z.object({
  subject: z.string(),
  name: z.string(),
  roles: z.array(z.string()),
});
export type Me = z.infer<typeof meSchema>;

/** The backend's URL for an API path, under the app's base path. */
/** The backend refused or failed a call: the message for a person, the status for the code. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * TanStack Query's retry rule: up to three tries, but none after a 401 or 403, which a retry does
 * not change and which would keep the page loading for seconds before it says so.
 */
export function retryUnlessRefused(failures: number, error: unknown): boolean {
  if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return false;
  return failures < 3;
}

export function apiUrl(path: string): string {
  return `${import.meta.env.BASE_URL}api/${path.replace(/^\//, "")}`;
}

/** Reads the sign-in settings once, at start, and keeps them for `accessToken`. */
export async function loadAuthConfig(): Promise<AuthConfig> {
  const res = await fetch(apiUrl("auth-config"));
  if (!res.ok) {
    throw new Error(`The sign-in settings could not be read (HTTP ${String(res.status)}).`);
  }
  signIn = authConfigSchema.parse(await res.json());
  return signIn;
}

/**
 * The signed-in user's access token, from where oidc-client-ts keeps the user (session storage,
 * under its authority and client id), or null when nobody is signed in or the token has expired.
 * The key is oidc-client-ts 3.5.0's own (`UserManager._userStoreKey`): check it when that version
 * changes, since a different key reads as nobody signed in.
 */
export function accessToken(): string | null {
  if (!signIn.enabled) return null;
  const stored = sessionStorage.getItem(`oidc.user:${signIn.authority}:${signIn.clientId}`);
  if (stored === null) return null;
  const user = OidcUser.fromStorageString(stored);
  return user.expired === true ? null : user.access_token;
}

/** A call to the backend with the access token on it when someone is signed in. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = accessToken();
  if (token !== null) headers.set("Authorization", `Bearer ${token}`);
  return fetch(apiUrl(path), { ...init, headers });
}

/** One user, or an error naming the status when the backend refuses. */
export async function fetchUser(id: number): Promise<User> {
  const res = await apiFetch(`users/${String(id)}`);
  if (!res.ok) {
    throw new ApiError(`The user could not be read (HTTP ${String(res.status)}).`, res.status);
  }
  return userSchema.parse(await res.json());
}

/** The signed-in user and their roles, as the backend sees them. */
export async function fetchMe(): Promise<Me> {
  const res = await apiFetch("me");
  if (!res.ok) {
    throw new ApiError(`Your account could not be read (HTTP ${String(res.status)}).`, res.status);
  }
  return meSchema.parse(await res.json());
}
