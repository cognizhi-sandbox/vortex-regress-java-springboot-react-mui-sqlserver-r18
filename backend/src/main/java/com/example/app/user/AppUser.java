package com.example.app.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * A user of the application. The table is {@code app_user}: {@code user} is a reserved word in
 * both PostgreSQL and SQL Server. Changing this class changes the schema: regenerate
 * src/main/resources/db/schema.sql (see README.md), or the schema test fails.
 */
@Entity
@Table(name = "app_user")
public class AppUser {

  @Id private Long id;

  @Column(nullable = false, length = 200)
  private String name;

  @Column(nullable = false, length = 320, unique = true)
  private String email;

  protected AppUser() {}

  public AppUser(Long id, String name, String email) {
    this.id = id;
    this.name = name;
    this.email = email;
  }

  public Long getId() {
    return id;
  }

  public String getName() {
    return name;
  }

  public String getEmail() {
    return email;
  }
}
