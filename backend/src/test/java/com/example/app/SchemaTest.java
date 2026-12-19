package com.example.app;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.persistence.EntityManagerFactory;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

/**
 * The committed DDL, src/main/resources/db/schema.sql, is what Hibernate generates from the
 * entities. A kept database is changed with that file, never by the application, so an entity
 * changed without regenerating it fails here. Regenerate it with
 * `REGENERATE_SCHEMA=1 ./mvnw test -Dtest=SchemaTest`, then commit the file. The file names no
 * schema: a kept database's is set by DATABASE_SCHEMA.
 */
@SpringBootTest(
    properties = {
      // Setting the script action stops Hibernate reading ddl-auto, so the database action is
      // set again here: the tables are dropped and created as the throwaway profile does.
      "spring.jpa.properties.jakarta.persistence.schema-generation.database.action=drop-and-create",
      "spring.jpa.properties.jakarta.persistence.schema-generation.scripts.action=create",
      "spring.jpa.properties.jakarta.persistence.schema-generation.scripts.create-target="
          + SchemaTest.GENERATED,
      "spring.jpa.properties.hibernate.hbm2ddl.schema-generation.script.append=false",
      "spring.jpa.properties.hibernate.hbm2ddl.delimiter=;",
      "spring.jpa.properties.hibernate.format_sql=true"
    })
@ActiveProfiles("throwaway")
@Import(TestDatabase.class)
class SchemaTest {

  static final String GENERATED = "target/generated-schema.sql";
  static final Path COMMITTED = Path.of("src/main/resources/db/schema.sql");

  @Autowired private EntityManagerFactory entityManagerFactory;

  @Test
  void theCommittedSchemaIsTheGeneratedOne() throws IOException {
    Object schema = entityManagerFactory.getProperties().get("hibernate.default_schema");
    String generated =
        withoutSchema(Files.readString(Path.of(GENERATED)), schema == null ? "" : schema.toString());
    if ("1".equals(System.getenv("REGENERATE_SCHEMA"))) {
      Files.writeString(COMMITTED, generated);
    }
    assertThat(generated)
        .as(
            "src/main/resources/db/schema.sql is not what the entities generate: run"
                + " REGENERATE_SCHEMA=1 ./mvnw test -Dtest=SchemaTest and commit the file")
        .isEqualTo(Files.readString(COMMITTED));
  }

  /** The DDL without the schema the throwaway profile ran in, which differs per process. */
  static String withoutSchema(String ddl, String schema) {
    if (schema.isBlank()) return ddl;
    return ddl.replaceAll("(?im)^\\s*create schema " + Pattern.quote(schema) + ";\\R+", "")
        .replace(schema + ".", "");
  }
}
