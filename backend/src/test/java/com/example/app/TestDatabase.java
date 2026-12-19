package com.example.app;

import com.zaxxer.hikari.HikariDataSource;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import javax.sql.DataSource;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

/**
 * The database the tests use: the one Vortex gives each workspace and CI job, named by
 * DATABASE_URL, DATABASE_USER and DATABASE_PASSWORD. Each test process works in a schema of its
 * own in it (config/ThrowawayDatabase.java), so runs that overlap do not meet.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestDatabase {

  static final String MISSING =
      "The SQL Server tests need a database: set DATABASE_URL, DATABASE_USER and"
          + " DATABASE_PASSWORD (README.md, \"The database\").";

  @Bean
  DataSource dataSource() {
    HikariDataSource dataSource = new HikariDataSource();
    dataSource.setJdbcUrl(env("DATABASE_URL"));
    dataSource.setUsername(env("DATABASE_USER"));
    dataSource.setPassword(env("DATABASE_PASSWORD"));
    return dataSource;
  }

  /** A plain connection to the database, outside any application context. */
  static Connection connect() throws SQLException {
    return DriverManager.getConnection(
        env("DATABASE_URL"), env("DATABASE_USER"), env("DATABASE_PASSWORD"));
  }

  private static String env(String name) {
    String value = System.getenv(name);
    if (value == null || value.isBlank()) throw new IllegalStateException(MISSING);
    return value;
  }
}
