package com.example.app;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;

/**
 * With no profile the application treats its database as kept: started against an empty schema,
 * it refuses to start and creates nothing (PRD 116 D13).
 */
class KeptDatabaseTest {

  @Test
  void refusesAnEmptyDatabaseAndCreatesNothing() throws Exception {
    String schema = "k_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
    try (Connection c = TestDatabase.connect();
        Statement st = c.createStatement()) {
      st.execute("CREATE SCHEMA " + schema);
      try {
        assertThatThrownBy(
                () ->
                    new SpringApplicationBuilder(Application.class)
                        .run(
                            "--spring.jpa.properties.hibernate.default_schema=" + schema,
                            "--server.port=0")
                        .close())
            .hasStackTraceContaining("missing table");
        try (PreparedStatement q =
            c.prepareStatement("SELECT count(*) FROM sys.objects WHERE schema_id = SCHEMA_ID(?)")) {
          q.setString(1, schema);
          try (ResultSet rs = q.executeQuery()) {
            rs.next();
            assertThat(rs.getInt(1)).isZero();
          }
        }
      } finally {
        st.execute("DROP SCHEMA " + schema);
      }
    }
  }
}
