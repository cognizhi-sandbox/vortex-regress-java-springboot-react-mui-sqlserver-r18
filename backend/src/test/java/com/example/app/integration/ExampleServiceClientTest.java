package com.example.app.integration;

import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.ok;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.github.tomakehurst.wiremock.WireMockServer;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

class ExampleServiceClientTest {

  @Test
  void callsTheServiceAtTheAddressGiven() {
    WireMockServer service = new WireMockServer(options().dynamicPort());
    service.start();
    try {
      service.stubFor(get("/status").willReturn(ok("up")));
      assertThat(new ExampleServiceClient(RestClient.builder(), service.baseUrl()).status()).isEqualTo("up");
    } finally {
      service.stop();
    }
  }

  @Test
  void saysWhichSettingIsMissingWithNoAddress() {
    assertThatThrownBy(() -> new ExampleServiceClient(RestClient.builder(), "  ").status())
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("VORTEX_INTERFACE_URL_EXAMPLE_V1");
  }
}
