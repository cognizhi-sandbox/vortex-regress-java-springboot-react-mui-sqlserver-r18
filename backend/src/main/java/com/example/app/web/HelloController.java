package com.example.app.web;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HelloController {

  /** A sample business meter: /actuator/prometheus shows it as app_greetings_total. */
  private final Counter greetings;

  public HelloController(MeterRegistry meters) {
    this.greetings =
        Counter.builder("app.greetings").description("Greetings answered").register(meters);
  }

  @GetMapping("/api/hello")
  public Map<String, String> hello(@RequestParam(required = false) @Size(max = 100) String name) {
    greetings.increment();
    return Map.of("message", Greeting.of(name));
  }
}
