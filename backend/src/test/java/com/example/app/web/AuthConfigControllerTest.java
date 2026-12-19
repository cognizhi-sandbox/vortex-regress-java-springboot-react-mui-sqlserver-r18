package com.example.app.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.app.config.SecurityConfig;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

class AuthConfigControllerTest {

  @Nested
  @WebMvcTest(AuthConfigController.class)
  @Import(SecurityConfig.class)
  class WithNoProvider {

    @Autowired private MockMvcTester mvc;

    @Test
    void saysTheProviderIsOff() {
      var body = assertThat(mvc.get().uri("/api/auth-config")).hasStatusOk().bodyJson();
      body.extractingPath("$.enabled").isEqualTo(false);
      body.extractingPath("$.authority").isEqualTo("");
    }
  }

  @Nested
  @WebMvcTest(
      controllers = AuthConfigController.class,
      properties = {
        "app.security.issuer-uri=https://login.example/tenant/v2.0",
        "app.security.audience=client-1",
        "app.security.client-id=client-1",
        "app.security.scope=openid api://client-1/access_as_user"
      })
  @Import(SecurityConfig.class)
  class WithAProvider {

    @Autowired private MockMvcTester mvc;

    @Test
    void namesTheProviderTheClientAndTheScopeWithNoToken() {
      var body = assertThat(mvc.get().uri("/api/auth-config")).hasStatusOk().bodyJson();
      body.extractingPath("$.enabled").isEqualTo(true);
      body.extractingPath("$.authority").isEqualTo("https://login.example/tenant/v2.0");
      body.extractingPath("$.clientId").isEqualTo("client-1");
      body.extractingPath("$.scope").isEqualTo("openid api://client-1/access_as_user");
    }
  }
}
