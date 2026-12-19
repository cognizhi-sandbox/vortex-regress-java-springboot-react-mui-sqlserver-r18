package com.example.app;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.app.config.ThrowawayDatabase;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ScriptStatementFailedException;
import org.springframework.test.context.ActiveProfiles;

/** The objects db/objects.sql makes load and work, in this context's own schema. */
@SpringBootTest
@ActiveProfiles("throwaway")
@Import(TestDatabase.class)
class DatabaseObjectsTest {

  @Autowired private JdbcTemplate jdbc;
  @Autowired private DataSource dataSource;
  @Autowired private ThrowawayDatabase.Schema schema;

  @Test
  void theTablesAreInThisContextsOwnSchema() {
    Integer tables =
        jdbc.queryForObject(
            "SELECT count(*) FROM sys.tables WHERE schema_id = SCHEMA_ID(?) AND name = 'app_user'",
            Integer.class,
            schema.name());
    assertThat(tables).isEqualTo(1);
  }

  @Test
  void theProcedureThrowsForAnUnknownUser() {
    assertThatThrownBy(() -> jdbc.update("EXEC " + schema.name() + ".rename_user ?, ?", 999L, "Nobody"))
        .hasMessageContaining("No user has that id.");
  }

  @Test
  void theProcedureRenamesAUser() {
    jdbc.update("EXEC " + schema.name() + ".rename_user ?, ?", 2L, "Alan M. Turing");
    assertThat(
            jdbc.queryForObject(
                "SELECT name FROM " + schema.name() + ".app_user_name WHERE id = 2", String.class))
        .isEqualTo("Alan M. Turing");
  }

  @Test
  void theTriggerStoresEmailInLowerCase() {
    jdbc.update(
        "INSERT INTO " + schema.name() + ".app_user (id, name, email) VALUES (3, ?, ?)",
        "Grace Hopper",
        "Grace@Example.COM");
    assertThat(
            jdbc.queryForObject(
                "SELECT email FROM " + schema.name() + ".app_user WHERE id = 3", String.class))
        .isEqualTo("grace@example.com");
  }

  @Test
  void theDropRemovesASchemaAndEveryObjectInIt() {
    String other = schema.name() + "_d";
    jdbc.execute("CREATE SCHEMA " + other);
    ThrowawayDatabase.runScripts(
        dataSource,
        other,
        new ByteArrayResource(
            ("CREATE TABLE {schema}.app_user (id bigint PRIMARY KEY, name nvarchar(200),"
                    + " email nvarchar(320))\nGO\n")
                .getBytes(StandardCharsets.UTF_8)),
        new ClassPathResource("db/objects.sql"));
    ThrowawayDatabase.dropSchema(dataSource, other);
    assertThat(
            jdbc.queryForObject(
                "SELECT count(*) FROM sys.schemas WHERE name = ?", Integer.class, other))
        .isZero();
  }

  @Test
  void aSchemaIsDroppedOnceNoProcessHoldsItsLock() throws SQLException, InterruptedException {
    String abandoned = "t_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
    try (Connection owner = TestDatabase.connect()) {
      ThrowawayDatabase.holdLock(owner, abandoned);
      jdbc.execute("CREATE SCHEMA " + abandoned);
      ThrowawayDatabase.dropAbandonedSchemas(dataSource, schema.name());
      assertThat(schemaCount(abandoned)).as("its owner still holds the lock").isOne();
    }
    // close() returns before SQL Server has ended the session and freed its lock, so the test waits
    // up to 10 seconds for the lock to be free, then drops once. The wait reads the lock itself, so
    // a broken drop still fails at once (and within the mutation tester's time limit).
    for (int tries = 0; tries < 50 && !lockIsFree(abandoned); tries++) Thread.sleep(200);
    ThrowawayDatabase.dropAbandonedSchemas(dataSource, schema.name());
    assertThat(schemaCount(abandoned)).as("its owner's session has ended").isZero();
    assertThat(schemaCount(schema.name())).as("this context's own schema stays").isOne();
  }

  private boolean lockIsFree(String name) {
    return Integer.valueOf(1)
        .equals(
            jdbc.queryForObject(
                "SELECT APPLOCK_TEST('public', ?, 'Exclusive', 'Session')", Integer.class, name));
  }

  private Integer schemaCount(String name) {
    return jdbc.queryForObject("SELECT count(*) FROM sys.schemas WHERE name = ?", Integer.class, name);
  }

  @Test
  void aFailedStatementStopsTheScripts() {
    ByteArrayResource broken =
        new ByteArrayResource(
            "SELECT * FROM {schema}.no_such_table\nGO\n".getBytes(StandardCharsets.UTF_8));
    assertThatThrownBy(() -> ThrowawayDatabase.runScripts(dataSource, schema.name(), broken))
        .isInstanceOf(ScriptStatementFailedException.class);
  }
}
