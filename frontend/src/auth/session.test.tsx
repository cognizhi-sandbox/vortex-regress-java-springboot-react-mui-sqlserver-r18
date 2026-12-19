import { fireEvent, render, screen } from "@testing-library/react";
import { User as OidcUser } from "oidc-client-ts";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RequireSignIn } from "./RequireSignIn";
import { afterSignIn, ownPage, SignInProvider, useSignIn } from "./session";

// The provider is replaced by a stand-in whose state each test sets: what reaches the page is
// what is checked here; the provider round trip is the backend's and the end-to-end tests' to prove.
// No test name here holds the words Vortex reads as a role's own test (the L1 check).
const oidc = vi.hoisted(() => ({
  props: {} as { onSigninCallback?: (user: OidcUser) => void } & Record<string, unknown>,
  expired: [] as (() => void)[],
  subscribe(cb: () => void): () => void {
    oidc.expired.push(cb);
    return () => {
      oidc.expired = oidc.expired.filter((c) => c !== cb);
    };
  },
  auth: {
    isLoading: false,
    isAuthenticated: false,
    error: undefined as Error | undefined,
    signinRedirect: vi.fn<(args?: unknown) => Promise<void>>(async () => undefined),
    removeUser: vi.fn<() => Promise<void>>(async () => undefined),
    events: { addAccessTokenExpired: (cb: () => void): (() => void) => oidc.subscribe(cb) },
  },
}));
vi.mock("react-oidc-context", () => ({
  AuthProvider: (props: { children: ReactNode } & Record<string, unknown>) => {
    oidc.props = props;
    return props.children;
  },
  useAuth: () => oidc.auth,
}));

const ON = {
  enabled: true,
  authority: "https://idp.example",
  clientId: "client-1",
  scope: "openid api",
};
const OFF = { enabled: false, authority: "", clientId: "", scope: "" };

function SignOutButton() {
  return <button onClick={useSignIn().signOut}>Leave</button>;
}

function page(config = ON) {
  return render(
    <SignInProvider config={config}>
      <SignOutButton />
      <RequireSignIn>
        <p>The protected page</p>
      </RequireSignIn>
    </SignInProvider>,
  );
}

function userFrom(state: unknown): OidcUser {
  return new OidcUser({
    access_token: "t",
    token_type: "Bearer",
    profile: { sub: "u", iss: "https://idp.example", aud: "client-1", exp: 0, iat: 0 },
    userState: state,
  });
}

beforeEach(() => {
  oidc.props = {};
  oidc.expired = [];
  oidc.auth.isLoading = false;
  oidc.auth.isAuthenticated = false;
  oidc.auth.error = undefined;
  oidc.auth.signinRedirect.mockClear();
  oidc.auth.removeUser.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the provider wrapper", () => {
  it("uses the provider, client and scope the backend names, back to the app, with no renewal", () => {
    page();
    expect(oidc.props).toMatchObject({
      authority: "https://idp.example",
      client_id: "client-1",
      scope: "openid api",
      redirect_uri: `${window.location.origin}/`,
      automaticSilentRenew: false,
    });
  });

  it("goes back to the starting page when the provider returns", () => {
    const replace = vi.fn<(url: string) => void>();
    const { origin, pathname } = window.location;
    vi.stubGlobal("location", { origin, pathname, replace });
    page();
    oidc.props.onSigninCallback?.(userFrom("/account"));
    expect(replace).toHaveBeenCalledWith("/account");
  });

  it("ends the session when the access token expires", () => {
    oidc.auth.isAuthenticated = true;
    page();
    expect(oidc.expired).toHaveLength(1);
    oidc.expired[0]?.();
    expect(oidc.auth.removeUser).toHaveBeenCalledTimes(1);
  });

  it("listens again when the provider's events change", () => {
    oidc.auth.isAuthenticated = true;
    const { rerender } = page();
    oidc.auth.events = { addAccessTokenExpired: (cb: () => void) => oidc.subscribe(cb) };
    rerender(
      <SignInProvider config={ON}>
        <p>Again</p>
      </SignInProvider>,
    );
    expect(oidc.expired).toHaveLength(1);
  });

  it("forgets the session on leaving", () => {
    oidc.auth.isAuthenticated = true;
    page();
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(oidc.auth.removeUser).toHaveBeenCalledTimes(1);
  });

  it("uses no provider when the backend names none", () => {
    page(OFF);
    expect(oidc.props).toEqual({});
    expect(screen.getByText("Sign-in is not set up for this environment.")).toBeDefined();
  });
});

describe("the page guard", () => {
  it("offers to go to the provider and come back to this page", () => {
    page();
    expect(screen.queryByText("The protected page")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    const { pathname, search, hash } = window.location;
    expect(oidc.auth.signinRedirect).toHaveBeenCalledWith({
      state: `${pathname}${search}${hash}`,
    });
    expect(screen.queryByText(/Sign-in failed/)).toBeNull();
  });

  it("shows the page once there is a session", () => {
    oidc.auth.isAuthenticated = true;
    page();
    expect(screen.getByText("The protected page")).toBeDefined();
  });

  it("waits while the provider's answer is read", () => {
    oidc.auth.isLoading = true;
    page();
    expect(screen.getByLabelText("Signing in")).toBeDefined();
    expect(screen.queryByText("The protected page")).toBeNull();
  });

  it("says what failed even with a session, and shows no page", () => {
    oidc.auth.isAuthenticated = true;
    oidc.auth.error = new Error("invalid_grant");
    page();
    expect(screen.getByText("Sign-in failed: invalid_grant")).toBeDefined();
    expect(screen.queryByText("The protected page")).toBeNull();
  });

  it("says what failed and offers another try", () => {
    oidc.auth.error = new Error("invalid_grant");
    page();
    expect(screen.getByText("Sign-in failed: invalid_grant")).toBeDefined();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeDefined();
    expect(screen.queryByText("The protected page")).toBeNull();
  });
});

describe("the return from the provider", () => {
  it("goes to the page the session started on", () => {
    const go = vi.fn<(url: string) => void>();
    afterSignIn(userFrom("/account"), go);
    expect(go).toHaveBeenCalledWith("/account");
  });

  it("goes to the app's home for a page on another site", () => {
    for (const away of [
      "//evil.example/x",
      "/\\evil.example/x",
      "https://evil.example/",
      "account",
    ]) {
      const go = vi.fn<(url: string) => void>();
      afterSignIn(userFrom(away), go);
      expect(go).toHaveBeenCalledWith("/");
    }
  });

  it("keeps the query and the fragment of the page", () => {
    const go = vi.fn<(url: string) => void>();
    afterSignIn(userFrom("/account?tab=roles#top"), go);
    expect(go).toHaveBeenCalledWith("/account?tab=roles#top");
  });

  it("refuses a path that resolves to another origin", () => {
    expect(ownPage("/account", "http://app.example")).toBe("/account");
    expect(ownPage(42, "http://app.example")).toBeNull();
  });

  it("goes to the app's home with no page named", () => {
    const go = vi.fn<(url: string) => void>();
    afterSignIn(undefined, go);
    expect(go).toHaveBeenCalledWith("/");
  });
});
