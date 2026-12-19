package com.example.app;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.Properties;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

/**
 * Every outside service the application calls has a stand-in address in the acceptance profile.
 * The acceptance suite starts the application with that profile and each spec starts its own
 * stand-in on 9182 to 9189, so a service whose address the profile leaves out is called at its real
 * address, or none, and every spec of it fails for a reason no change to the product fixes (Vortex
 * plan 175 run 15, G45). Add the line when you add the service's address to application.properties,
 * with the port the locked specs' stand-in for it listens on.
 */
class AcceptanceProfileTest {

  static final Pattern SERVICE_URL = Pattern.compile("app\\.integration\\.[a-z0-9-]+\\.url");
  static final Pattern STAND_IN = Pattern.compile("http://localhost:918[2-9]/?");

  static Properties load(String resource) throws IOException {
    try (InputStream in = AcceptanceProfileTest.class.getResourceAsStream("/" + resource)) {
      assertThat(in).as(resource).isNotNull();
      Properties props = new Properties();
      props.load(in);
      return props;
    }
  }

  @Test
  void everyOutsideServiceHasAStandInAddress() throws IOException {
    Properties main = load("application.properties");
    Properties acceptance = load("application-acceptance.properties");
    Map<String, String> byPort = new HashMap<>();
    for (String key : main.stringPropertyNames()) {
      if (!SERVICE_URL.matcher(key).matches()) continue;
      String address = acceptance.getProperty(key);
      assertThat(address)
          .as("%s in application-acceptance.properties: the stand-in's address", key)
          .isNotNull()
          .matches(STAND_IN);
      String other = byPort.put(address.replaceAll("/$", ""), key);
      assertThat(other).as("%s and %s share a stand-in's port", key, other).isNull();
    }
  }
}
