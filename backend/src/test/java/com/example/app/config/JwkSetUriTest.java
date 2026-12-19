package com.example.app.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.app.account.MeController;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/**
 * With OIDC_JWK_SET_URI the keys come from that address and the issuer is still the one the
 * browser sees: here the issuer names an address with no provider at all, so a pass shows the
 * keys were read from the other address and the issuer checked by name only.
 */
@WebMvcTest(MeController.class)
@Import(SecurityConfig.class)
class JwkSetUriTest {

  static final TestIssuer keys = new TestIssuer();
  static final String BROWSER_ISSUER = "http://localhost:1/idp/preview";

  @DynamicPropertySource
  static void provider(DynamicPropertyRegistry props) {
    props.add("app.security.issuer-uri", () -> BROWSER_ISSUER);
    props.add("app.security.jwk-set-uri", keys::otherJwkSetUri);
    props.add("app.security.audience", () -> TestIssuer.AUDIENCE);
    props.add("app.security.client-id", () -> "test-client");
  }

  @AfterAll
  static void stop() {
    keys.close();
  }

  @Autowired private MockMvcTester mvc;

  @Test
  void readsTheKeysFromTheirOwnAddress() {
    assertThat(
            mvc.get()
                .uri("/api/me")
                .header("Authorization", "Bearer " + keys.tokenFromIssuer(BROWSER_ISSUER, "Admin")))
        .hasStatusOk();
  }

  @Test
  void stillChecksTheIssuer() {
    assertThat(
            mvc.get().uri("/api/me").header("Authorization", "Bearer " + keys.token("Admin")))
        .hasStatus(HttpStatus.UNAUTHORIZED);
  }
}
