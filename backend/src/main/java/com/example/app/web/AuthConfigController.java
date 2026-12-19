package com.example.app.web;

import com.example.app.config.SignInProperties;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * What the frontend signs in with, read at run time so one build serves every environment: a
 * preview's stand-in provider, staging's and production's real one. Public, and it holds no
 * secret: the frontend is a public client using PKCE.
 */
@RestController
public class AuthConfigController {

  /** Sign-in is off when `enabled` is false, and the other fields are then empty. */
  public record AuthConfig(boolean enabled, String authority, String clientId, String scope) {}

  private final SignInProperties signIn;

  public AuthConfigController(SignInProperties signIn) {
    this.signIn = signIn;
  }

  @GetMapping("/api/auth-config")
  public AuthConfig authConfig() {
    if (!signIn.enabled()) return new AuthConfig(false, "", "", "");
    return new AuthConfig(true, signIn.issuerUri(), signIn.clientId(), signIn.scope());
  }
}
