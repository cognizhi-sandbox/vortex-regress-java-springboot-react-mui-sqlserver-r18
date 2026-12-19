package com.example.app.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.BDDMockito.given;

import com.example.app.config.SecurityConfig;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(UserController.class)
@Import(SecurityConfig.class)
class UserControllerTest {

  @Autowired private MockMvcTester mvc;

  @MockitoBean private AppUserRepository users;

  @Test
  void readsOneUser() {
    given(users.findById(1L)).willReturn(Optional.of(new AppUser(1L, "Ada", "ada@example.com")));
    assertThat(mvc.get().uri("/api/users/1"))
        .hasStatusOk()
        .bodyJson()
        .extractingPath("$.name")
        .isEqualTo("Ada");
  }

  @Test
  void answersNotFoundForAMissingUser() {
    given(users.findById(9L)).willReturn(Optional.empty());
    assertThat(mvc.get().uri("/api/users/9")).hasStatus(HttpStatus.NOT_FOUND);
  }

  @Test
  void refusesAnotherApiPathWithNoToken() {
    assertThat(mvc.get().uri("/api/users")).hasStatus(HttpStatus.UNAUTHORIZED);
  }
}
