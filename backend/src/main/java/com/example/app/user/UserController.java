package com.example.app.user;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class UserController {

  /** What the API answers for a user: the entity itself never leaves the service. */
  public record UserView(long id, String name, String email) {}

  private final AppUserRepository users;

  public UserController(AppUserRepository users) {
    this.users = users;
  }

  @GetMapping("/api/users/{id}")
  public UserView user(@PathVariable long id) {
    return users
        .findById(id)
        .map(u -> new UserView(u.getId(), u.getName(), u.getEmail()))
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No user " + id));
  }
}
