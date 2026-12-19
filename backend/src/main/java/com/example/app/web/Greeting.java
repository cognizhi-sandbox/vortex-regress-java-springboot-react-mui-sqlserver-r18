package com.example.app.web;

/** The greeting the home page and {@code GET /api/hello} show. */
public final class Greeting {

  private Greeting() {}

  /** "Hello, world" for no name, "Hello, Ada" for Ada. */
  public static String of(String name) {
    return name == null || name.isBlank() ? "Hello, world" : "Hello, " + name.strip();
  }
}
