package com.example.app.account;

import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The signed-in user as the API sees them, and a sample of a role check. Replace the role `Admin`
 * with the roles your product's sign-in record names.
 */
@RestController
public class MeController {

  /** Who is signed in: their subject, a display name and their roles. */
  public record Me(String subject, String name, List<String> roles) {}

  @GetMapping("/api/me")
  public Me me(JwtAuthenticationToken auth) {
    String name = auth.getToken().getClaimAsString("name");
    if (name == null) name = auth.getToken().getClaimAsString("preferred_username");
    if (name == null) name = auth.getName();
    List<String> roles =
        auth.getAuthorities().stream()
            .map(GrantedAuthority::getAuthority)
            .filter(a -> a.startsWith("ROLE_"))
            .map(a -> a.substring("ROLE_".length()))
            .sorted()
            .toList();
    return new Me(auth.getName(), name, roles);
  }

  /** Only a user with the role Admin may call this; any other signed-in user is answered 403. */
  @GetMapping("/api/me/admin")
  @PreAuthorize("hasRole('Admin')")
  public Me admin(JwtAuthenticationToken auth) {
    return me(auth);
  }
}
