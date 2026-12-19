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
 * Tokens from a stand-in provider: the API accepts one only with the provider's key, its issuer and
 * the API's audience, and a role reaches a role check. A test per role of the product follows this
 * pattern, named with SignIn and the role (for example BillingClerkSignInTest), so Vortex finds its
 * result in CI; this class carries no role's name, so it never stands in for one.
 */
@WebMvcTest(MeController.class)
@Import(SecurityConfig.class)
class TokenCheckTest {

  static final TestIssuer issuer = new TestIssuer();

  @DynamicPropertySource
  static void provider(DynamicPropertyRegistry props) {
    props.add("app.security.issuer-uri", issuer::issuer);
    props.add("app.security.audience", () -> TestIssuer.AUDIENCE);
    props.add("app.security.client-id", () -> "test-client");
  }

  @AfterAll
  static void stop() {
    issuer.close();
  }

  @Autowired private MockMvcTester mvc;

  private MockMvcTester.MockMvcRequestBuilder me(String path, String token) {
    return mvc.get().uri(path).header("Authorization", "Bearer " + token);
  }

  @Test
  void readsSubjectNameAndRolesFromTheToken() {
    var answer = assertThat(me("/api/me", issuer.token("Reader", "Admin"))).hasStatusOk().bodyJson();
    answer.extractingPath("$.subject").isEqualTo("user-1");
    answer.extractingPath("$.name").isEqualTo("Test Person");
    answer.extractingPath("$.roles").isEqualTo(java.util.List.of("Admin", "Reader"));
  }

  @Test
  void namesThePersonByUsernameWhenTheTokenHasNoName() {
    String token =
        issuer.tokenWith(
            c -> c.claim("name", null).claim("preferred_username", "person@example.test"));
    assertThat(me("/api/me", token))
        .hasStatusOk()
        .bodyJson()
        .extractingPath("$.name")
        .isEqualTo("person@example.test");
  }

  @Test
  void namesThePersonBySubjectWithNoNameAtAll() {
    assertThat(me("/api/me", issuer.tokenWith(c -> c.claim("name", null))))
        .hasStatusOk()
        .bodyJson()
        .extractingPath("$.name")
        .isEqualTo("user-1");
  }

  @Test
  void refusesATokenWithNoAudience() {
    assertThat(me("/api/me", issuer.tokenWith(c -> c.audience((String) null), "Admin")))
        .hasStatus(HttpStatus.UNAUTHORIZED);
  }

  @Test
  void letsTheSampleRoleThroughTheRoleCheck() {
    assertThat(me("/api/me/admin", issuer.token("Admin"))).hasStatusOk();
  }

  @Test
  void refusesAnotherRoleAtTheRoleCheck() {
    assertThat(me("/api/me/admin", issuer.token("Reader"))).hasStatus(HttpStatus.FORBIDDEN);
    assertThat(me("/api/me/admin", issuer.token())).hasStatus(HttpStatus.FORBIDDEN);
  }

  @Test
  void refusesNoToken() {
    assertThat(mvc.get().uri("/api/me")).hasStatus(HttpStatus.UNAUTHORIZED);
  }

  @Test
  void refusesATokenSignedByAnotherKey() {
    assertThat(me("/api/me", issuer.tokenSignedByAnotherKey("Admin")))
        .hasStatus(HttpStatus.UNAUTHORIZED);
  }

  @Test
  void refusesATokenForAnotherApplication() {
    assertThat(me("/api/me", issuer.tokenFor("another-api", "Admin")))
        .hasStatus(HttpStatus.UNAUTHORIZED);
  }

  @Test
  void refusesATokenFromAnotherIssuer() {
    assertThat(me("/api/me", issuer.tokenFromIssuer("https://other.example", "Admin")))
        .hasStatus(HttpStatus.UNAUTHORIZED);
  }
}
