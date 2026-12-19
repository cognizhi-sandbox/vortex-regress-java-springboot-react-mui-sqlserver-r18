package com.example.app.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class GreetingTest {

  @Test
  void greetsTheWorldWithNoName() {
    assertThat(Greeting.of(null)).isEqualTo("Hello, world");
    assertThat(Greeting.of("  ")).isEqualTo("Hello, world");
  }

  @Test
  void greetsByName() {
    assertThat(Greeting.of(" Ada ")).isEqualTo("Hello, Ada");
  }
}
