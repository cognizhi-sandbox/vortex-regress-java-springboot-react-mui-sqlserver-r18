package com.example.app.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.app.config.SecurityConfig;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(HelloController.class)
@Import({SecurityConfig.class, SimpleMeterRegistry.class})
class HelloControllerTest {

  @Autowired private MockMvcTester mvc;

  @Autowired private MeterRegistry meters;

  @Test
  void answersWithNoToken() {
    assertThat(mvc.get().uri("/api/hello"))
        .hasStatusOk()
        .bodyJson()
        .extractingPath("$.message")
        .isEqualTo("Hello, world");
  }

  @Test
  void refusesANameLongerThanItsLimit() {
    assertThat(mvc.get().uri("/api/hello?name=" + "a".repeat(101))).hasStatus(400);
    assertThat(mvc.get().uri("/api/hello?name=" + "a".repeat(100))).hasStatusOk();
  }

  @Test
  void countsEachGreeting() {
    double before = meters.counter("app.greetings").count();
    assertThat(mvc.get().uri("/api/hello")).hasStatusOk();
    assertThat(meters.counter("app.greetings").count()).isEqualTo(before + 1);
  }
}
