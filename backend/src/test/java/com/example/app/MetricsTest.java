package com.example.app;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** The whole application serves its meters in Prometheus's format, to a signed-in caller only. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("throwaway")
@Import(TestDatabase.class)
class MetricsTest {

  @Autowired private MockMvcTester mvc;

  @Test
  void servesTheApplicationsMetersInPrometheusFormat() {
    assertThat(mvc.get().uri("/api/hello")).hasStatusOk();
    assertThat(mvc.get().uri("/actuator/prometheus").with(jwt()))
        .hasStatusOk()
        .bodyText()
        .contains("app_greetings_total");
  }

  @Test
  void refusesTheMetersWithNoToken() {
    assertThat(mvc.get().uri("/actuator/prometheus")).hasStatus(HttpStatus.UNAUTHORIZED);
  }
}
