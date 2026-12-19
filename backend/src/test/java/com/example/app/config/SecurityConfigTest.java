package com.example.app.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;

class SecurityConfigTest {

  private static SignInProperties signIn(String issuer, String audience) {
    return new SignInProperties(issuer, null, audience, null, null, null);
  }

  @Test
  void refusesToStartWithAnIssuerAndNoAudience() {
    assertThatThrownBy(() -> new SecurityConfig().jwtDecoder(signIn("https://idp.example", " ")))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("OIDC_AUDIENCE");
  }

  @Test
  void refusesToStartWithAnIssuerAndNoClientId() {
    SignInProperties noClient =
        new SignInProperties("https://idp.example", null, "api", null, " ", null);
    assertThatThrownBy(() -> new SecurityConfig().jwtDecoder(noClient))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("OIDC_CLIENT_ID");
  }

  @Test
  void refusesEveryTokenWithNoIssuer() {
    assertThatThrownBy(() -> new SecurityConfig().jwtDecoder(signIn("", "")).decode("x.y.z"))
        .isInstanceOf(BadJwtException.class)
        .hasMessageContaining("OIDC_ISSUER_URI");
  }

  @Test
  void readsRolesFromTheClaimNamed() {
    Jwt jwt =
        new Jwt(
            "t",
            Instant.now(),
            Instant.now().plusSeconds(60),
            Map.of("alg", "RS256"),
            Map.of("sub", "u", "groups", List.of("Admin"), "roles", List.of("Reader")));
    List<String> authorities =
        SecurityConfig.roles("groups").convert(jwt).getAuthorities().stream()
            .map(GrantedAuthority::getAuthority)
            .filter(a -> a.startsWith("ROLE_"))
            .toList();
    // Spring Security 7 also grants FACTOR_BEARER, the factor the token was presented with.
    assertThat(authorities).containsExactly("ROLE_Admin");
  }

  @Test
  void fillsTheDefaults() {
    SignInProperties props = new SignInProperties(null, null, null, " ", null, "");
    assertThat(props.enabled()).isFalse();
    assertThat(props.rolesClaim()).isEqualTo("roles");
    assertThat(props.scope()).isEqualTo("openid profile");
    assertThat(props.issuerUri()).isEmpty();
    assertThat(new SignInProperties(" https://idp ", null, null, "r", null, "s").issuerUri())
        .isEqualTo("https://idp");
  }
}
