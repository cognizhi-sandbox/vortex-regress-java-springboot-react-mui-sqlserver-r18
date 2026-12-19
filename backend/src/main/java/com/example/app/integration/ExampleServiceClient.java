package com.example.app.integration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * A sample client of an outside service, with Spring's RestClient. Its address is a setting
 * (`app.integration.example.url`), which reads VORTEX_INTERFACE_URL_EXAMPLE_V1 first: where Vortex
 * runs the product (a preview, staging) it gives each registered interface's address in
 * VORTEX_INTERFACE_URL_<KEY>, a stub that follows the contract or the live system through its
 * gateway. The application never holds the outside system's key there: the gateway adds it. Copy
 * this for each interface the product consumes, with its own key.
 */
@Component
public class ExampleServiceClient {

  private final String base;
  private final RestClient http;

  /**
   * Built from Boot's RestClient.Builder, so the client has the timeouts in
   * `spring.http.clients.*` and its calls are measured (http.client.requests).
   */
  public ExampleServiceClient(
      RestClient.Builder builder, @Value("${app.integration.example.url:}") String base) {
    this.base = base.strip();
    this.http =
        builder.baseUrl(this.base.isEmpty() ? "http://example-service.invalid" : this.base).build();
  }

  /** The service's status, as it answers GET /status. */
  public String status() {
    if (base.isEmpty()) {
      throw new IllegalStateException(
          "The example service has no address: set VORTEX_INTERFACE_URL_EXAMPLE_V1 (or"
              + " EXAMPLE_SERVICE_URL).");
    }
    return http.get().uri("/status").retrieve().body(String.class);
  }
}
