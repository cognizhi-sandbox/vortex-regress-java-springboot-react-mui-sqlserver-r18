import type { User } from "oidc-client-ts";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { AuthProvider, useAuth } from "react-oidc-context";

import type { AuthConfig } from "../lib/api";

/** What a page needs to know about sign-in, whether it is on or off. */
export interface SignInState {
  enabled: boolean;
  isLoading: boolean;
  isSignedIn: boolean;
  error: string | null;
  signIn: () => void;
  signOut: () => void;
}

const OFF: SignInState = {
  enabled: false,
  isLoading: false,
  isSignedIn: false,
  error: null,
  signIn: () => undefined,
  signOut: () => undefined,
};

const SignInContext = createContext<SignInState>(OFF);

/** The sign-in state of the app, inside a SignInProvider. */
export function useSignIn(): SignInState {
  return useContext(SignInContext);
}

/**
 * The page to return to, if it is a page of this app: a path starting with one "/" on this origin.
 * Anything else, such as "//evil.example/x" (a path a browser reads as another site), is refused.
 */
export function ownPage(state: unknown, origin = window.location.origin): string | null {
  if (typeof state !== "string" || !state.startsWith("/") || /^\/[/\\]/.test(state)) return null;
  try {
    return new URL(state, origin).origin === origin ? state : null;
  } catch {
    return null;
  }
}

/**
 * After the provider sends the user back: go to the page they signed in from, which the sign-in
 * carried as its state, and drop the code from the address. A full load, so the router starts
 * on that page. A state that is not a page of this app goes to the app's home.
 */
export function afterSignIn(
  user: User | undefined,
  go: (url: string) => void = (url) => window.location.replace(url),
): void {
  go(ownPage(user?.state) ?? import.meta.env.BASE_URL);
}

function FromProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  // The session lasts as long as the access token. When it expires the user is signed out here
  // and asked to sign in again, which the provider's own session usually answers without a
  // password. There is no silent renewal: it would load the app in a hidden frame, which the
  // backend's X-Frame-Options: DENY refuses.
  const { events } = auth;
  useEffect(() => events.addAccessTokenExpired(() => void auth.removeUser()), [events, auth]);
  const state: SignInState = {
    enabled: true,
    isLoading: auth.isLoading,
    isSignedIn: auth.isAuthenticated,
    error: auth.error ? auth.error.message : null,
    signIn: () => {
      const { pathname, search, hash } = window.location;
      void auth.signinRedirect({ state: `${pathname}${search}${hash}` });
    },
    // Signs out of this app only: the provider's own session stays, so signing in again may not ask.
    signOut: () => void auth.removeUser(),
  };
  return <SignInContext value={state}>{children}</SignInContext>;
}

/**
 * Sign-in with the OpenID Connect provider the backend names (authorization code with PKCE, a
 * public client, no secret in the browser). Off when the backend has no provider.
 */
export function SignInProvider({ config, children }: { config: AuthConfig; children: ReactNode }) {
  if (!config.enabled) return <SignInContext value={OFF}>{children}</SignInContext>;
  const home = `${window.location.origin}${import.meta.env.BASE_URL}`;
  return (
    <AuthProvider
      authority={config.authority}
      client_id={config.clientId}
      scope={config.scope}
      redirect_uri={home}
      automaticSilentRenew={false}
      onSigninCallback={(user) => afterSignIn(user)}
    >
      <FromProvider>{children}</FromProvider>
    </AuthProvider>
  );
}
