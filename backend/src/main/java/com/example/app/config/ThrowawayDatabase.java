package com.example.app.config;

import jakarta.persistence.EntityManagerFactory;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.util.UUID;
import java.util.regex.Pattern;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.boot.hibernate.autoconfigure.HibernatePropertiesCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.EncodedResource;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ScriptStatementFailedException;

/**
 * The throwaway profile on SQL Server. Each application context gets a schema of its own in the
 * one database it is given, so the application, each test context and a mutation fork can share
 * that database: Hibernate creates the tables in it, then db/objects.sql and db/seed.sql run with
 * {schema} replaced by its name, and the schema is dropped when the context closes.
 *
 * <p>A process can stop without closing its context (a mutation tool's forks do). So each context
 * holds a session lock named after its schema for as long as it lives, taken before the schema
 * exists, and every start drops the schemas whose lock nobody holds: their process is gone, and
 * SQL Server releases a session's locks when its connection ends.
 */
@Configuration(proxyBeanMethods = false)
@Profile("throwaway")
public class ThrowawayDatabase {

  /** A line holding only GO ends a statement, as in SQL Server's own tools. */
  static final Pattern SEPARATOR = Pattern.compile("(?im)^[ \\t]*GO[ \\t]*$");

  /** The names this class gives a schema: t_ and 16 hexadecimal digits, as a LIKE pattern. */
  static final String NAME_PATTERN = "t[_]" + "[0-9a-f]".repeat(16);

  /** This context's schema, and the connection whose session holds its lock. */
  public static final class Schema implements AutoCloseable {

    private final String name;
    private final Connection lock;

    Schema(String name, Connection lock) {
      this.name = name;
      this.lock = lock;
    }

    public String name() {
      return name;
    }

    @Override
    public void close() throws SQLException {
      lock.close();
    }
  }

  private static final Logger log = LoggerFactory.getLogger(ThrowawayDatabase.class);

  @Bean(destroyMethod = "close")
  Schema throwawaySchema(DataSource dataSource) throws SQLException {
    String name = "t_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
    Connection lock = dataSource.getConnection();
    try {
      holdLock(lock, name);
    } catch (SQLException | RuntimeException e) {
      lock.close();
      throw e;
    }
    return new Schema(name, lock);
  }

  /** Takes the session lock named after a schema on this connection, until it closes. */
  public static void holdLock(Connection connection, String name) throws SQLException {
    try (PreparedStatement lock =
        connection.prepareStatement(
            "EXEC sp_getapplock @Resource = ?, @LockMode = 'Exclusive', @LockOwner = 'Session'")) {
      lock.setString(1, name);
      lock.execute();
    }
  }

  /** Drops every schema this class made whose lock nobody holds, except this context's. */
  public static void dropAbandonedSchemas(DataSource dataSource, String own) {
    JdbcTemplate jdbc = new JdbcTemplate(dataSource);
    for (String name :
        jdbc.queryForList(
            "SELECT name FROM sys.schemas WHERE name LIKE ? AND name <> ?"
                + " AND APPLOCK_TEST('public', name, 'Exclusive', 'Session') = 1",
            String.class,
            NAME_PATTERN,
            own)) {
      try {
        dropSchema(dataSource, name);
      } catch (RuntimeException e) {
        // Deliberately not rethrown: another process starting at the same moment may have
        // dropped it first, and a schema left over costs space, not correctness.
        log.warn("Could not drop the abandoned schema {}", name, e);
      }
    }
  }

  @Bean
  HibernatePropertiesCustomizer ownSchema(Schema schema) {
    return properties -> {
      properties.put("hibernate.default_schema", schema.name());
      properties.put("hibernate.hbm2ddl.create_namespaces", "true");
    };
  }

  /** Runs after the tables exist: it depends on the entity manager factory. */
  @Bean
  Scripts throwawayScripts(
      DataSource dataSource, Schema schema, EntityManagerFactory tablesCreated) {
    return new Scripts(dataSource, schema.name());
  }

  /**
   * Runs each script's statements in order with {schema} replaced. A failed statement throws,
   * which stops the start.
   */
  public static void runScripts(DataSource dataSource, String schema, Resource... scripts) {
    JdbcTemplate jdbc = new JdbcTemplate(dataSource);
    for (Resource script : scripts) {
      String text;
      try {
        text = script.getContentAsString(StandardCharsets.UTF_8).replace("{schema}", schema);
      } catch (IOException e) {
        throw new UncheckedIOException("Could not read " + script, e);
      }
      int number = 0;
      for (String statement : SEPARATOR.split(text)) {
        if (statement.lines().allMatch(line -> line.isBlank() || line.strip().startsWith("--"))) {
          continue;
        }
        number += 1;
        try {
          jdbc.execute(statement);
        } catch (DataAccessException e) {
          throw new ScriptStatementFailedException(
              statement.strip(), number, new EncodedResource(script), e);
        }
      }
    }
  }

  /** Drops every object of the schema, then the schema. */
  static final String DROP_SCHEMA =
      """
      DECLARE @s sysname = ?;
      DECLARE @sql nvarchar(max);
      SELECT @sql = STRING_AGG(CAST(N'ALTER TABLE ' + QUOTENAME(@s) + N'.'
          + QUOTENAME(OBJECT_NAME(f.parent_object_id)) + N' DROP CONSTRAINT ' + QUOTENAME(f.name)
          + N';' AS nvarchar(max)), N'')
        FROM sys.foreign_keys f WHERE f.schema_id = SCHEMA_ID(@s);
      IF @sql IS NOT NULL EXEC sp_executesql @sql;
      SELECT @sql = STRING_AGG(CAST(N'DROP '
          + CASE o.type WHEN 'V' THEN N'VIEW' WHEN 'P' THEN N'PROCEDURE' WHEN 'U' THEN N'TABLE'
              WHEN 'SO' THEN N'SEQUENCE' ELSE N'FUNCTION' END
          + N' ' + QUOTENAME(@s) + N'.' + QUOTENAME(o.name) + N';' AS nvarchar(max)), N'')
          WITHIN GROUP (ORDER BY CASE o.type WHEN 'U' THEN 2 WHEN 'SO' THEN 3 ELSE 1 END)
        FROM sys.objects o
        WHERE o.schema_id = SCHEMA_ID(@s) AND o.type IN ('V', 'P', 'FN', 'IF', 'TF', 'U', 'SO');
      IF @sql IS NOT NULL EXEC sp_executesql @sql;
      SET @sql = N'DROP SCHEMA ' + QUOTENAME(@s);
      IF SCHEMA_ID(@s) IS NOT NULL EXEC sp_executesql @sql;
      """;

  /** Drops a schema and every object in it. */
  public static void dropSchema(DataSource dataSource, String schema) {
    new JdbcTemplate(dataSource).update(DROP_SCHEMA, schema);
  }

  /** The scripts at start and the drop at stop. */
  public static final class Scripts implements InitializingBean, DisposableBean {

    private final DataSource dataSource;
    private final String schema;

    Scripts(DataSource dataSource, String schema) {
      this.dataSource = dataSource;
      this.schema = schema;
    }

    @Override
    public void afterPropertiesSet() {
      dropAbandonedSchemas(dataSource, schema);
      runScripts(
          dataSource,
          schema,
          new ClassPathResource("db/objects.sql"),
          new ClassPathResource("db/seed.sql"));
    }

    @Override
    public void destroy() {
      try {
        dropSchema(dataSource, schema);
      } catch (RuntimeException e) {
        // Deliberately not rethrown: the process is stopping either way, and its database is
        // dropped with the workspace or the CI job. A schema left behind costs space, nothing
        // else, since no other process uses its name.
        log.warn("Could not drop the throwaway schema {}", schema, e);
      }
    }
  }
}
