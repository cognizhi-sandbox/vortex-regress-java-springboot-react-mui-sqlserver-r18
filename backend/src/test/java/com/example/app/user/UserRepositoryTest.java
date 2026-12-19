package com.example.app.user;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.app.TestDatabase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

/** The whole application on a throwaway database: the schema, the scripts and the seed. */
@SpringBootTest
@ActiveProfiles("throwaway")
@Import(TestDatabase.class)
class UserRepositoryTest {

  @Autowired private AppUserRepository users;

  @Test
  void readsTheSeededUser() {
    assertThat(users.findById(1L)).get().extracting(AppUser::getName).isEqualTo("Ada Lovelace");
  }
}
