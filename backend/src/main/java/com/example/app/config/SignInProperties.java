package com.example.app.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * How the product signs its users in (application.properties, `app.security.*`), each from an
 * environment variable: the identity provider's issuer as the browser sees it (OIDC_ISSUER_URI),
 * where the API fetches its keys when that differs from the issuer's own document
 * (OIDC_JWK_SET_URI), the audience the API's tokens are issued for (OIDC_AUDIENCE), the claim the
 * roles arrive in (OIDC_ROLES_CLAIM), and what the frontend signs in as (OIDC_CLIENT_ID,
 * OIDC_SCOPE). With no issuer, sign-in is off: every token is refused and only public paths answer.
 */
@ConfigurationProperties("app.security")
public record SignInProperties(
    String issuerUri,
    String jwkSetUri,
    String audience,
    String rolesClaim,
    String clientId,
    String scope) {

  public SignInProperties {
    issuerUri = orEmpty(issuerUri);
    jwkSetUri = orEmpty(jwkSetUri);
    audience = orEmpty(audience);
    rolesClaim = rolesClaim == null || rolesClaim.isBlank() ? "roles" : rolesClaim;
    clientId = orEmpty(clientId);
    scope = scope == null || scope.isBlank() ? "openid profile" : scope;
  }

  /** Whether an identity provider is configured. */
  public boolean enabled() {
    return !issuerUri.isBlank();
  }

  private static String orEmpty(String value) {
    return value == null ? "" : value.trim();
  }
}
