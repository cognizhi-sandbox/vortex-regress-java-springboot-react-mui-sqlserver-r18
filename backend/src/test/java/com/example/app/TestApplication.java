package com.example.app;

import org.springframework.boot.SpringApplication;

/**
 * The application on a throwaway database, for `start`, the preview and the end-to-end tests:
 * `./mvnw spring-boot:test-run`. Never used in production: it lives with the tests.
 */
public class TestApplication {

  public static void main(String[] args) {
    SpringApplication.from(Application::main)
        .with(TestDatabase.class)
        .withAdditionalProfiles("throwaway")
        .run(args);
  }
}
