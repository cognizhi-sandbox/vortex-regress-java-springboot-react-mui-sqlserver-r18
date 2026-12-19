package com.example.app.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.app.config.SecurityConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(SpaController.class)
@Import(SecurityConfig.class)
class SpaControllerTest {

  @Autowired private MockMvcTester mvc;

  @Test
  void aClientRouteLoadsThePage() {
    assertThat(mvc.get().uri("/")).hasForwardedUrl("/index.html");
    assertThat(mvc.get().uri("/users/1")).hasForwardedUrl("/index.html");
  }

  @Test
  void theBuiltScriptsAreLeftToTheStaticHandler() {
    assertThat(mvc.get().uri("/assets/index-a1b2.js"))
        .satisfies(r -> assertThat(r.getMvcResult().getResponse().getForwardedUrl()).isNull());
  }
}
