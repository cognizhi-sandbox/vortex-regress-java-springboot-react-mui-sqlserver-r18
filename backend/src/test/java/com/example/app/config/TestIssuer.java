package com.example.app.config;

import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.function.UnaryOperator;

/**
 * A stand-in OpenID Connect provider for tests, on loopback: it serves its discovery document at
 * /.well-known/openid-configuration and its public key at /jwks, and signs its own tokens. A test
 * of a role signs a token with the role in the `roles` claim and calls the API with it. The keys
 * are also served at /other-address/jwks, where no discovery document is, for a test of
 * OIDC_JWK_SET_URI.
 */
public final class TestIssuer implements AutoCloseable {

  public static final String AUDIENCE = "test-api";

  private final WireMockServer server = new WireMockServer(options().dynamicPort());
  private final RSAKey key = generate("test-key");

  public TestIssuer() {
    server.start();
    String jwks = new JWKSet(key.toPublicJWK()).toString();
    server.stubFor(
        get("/.well-known/openid-configuration")
            .willReturn(
                okJson(
                    """
                    {"issuer":"%1$s","jwks_uri":"%1$s/jwks",
                     "authorization_endpoint":"%1$s/authorize","token_endpoint":"%1$s/token",
                     "response_types_supported":["code"],"subject_types_supported":["public"],
                     "id_token_signing_alg_values_supported":["RS256"]}"""
                        .formatted(issuer()))));
    server.stubFor(get("/jwks").willReturn(okJson(jwks)));
    server.stubFor(get("/other-address/jwks").willReturn(okJson(jwks)));
  }

  /** The issuer, as its tokens name it. */
  public String issuer() {
    return server.baseUrl();
  }

  /** Where its keys are served with no discovery document beside them. */
  public String otherJwkSetUri() {
    return server.baseUrl() + "/other-address/jwks";
  }

  /** A token for the API's audience with these roles. */
  public String token(String... roles) {
    return sign(key, issuer(), AUDIENCE, List.of(roles));
  }

  /** A token for another application's audience. */
  public String tokenFor(String audience, String... roles) {
    return sign(key, issuer(), audience, List.of(roles));
  }

  /** A token that names another issuer, signed with this one's key. */
  public String tokenFromIssuer(String issuer, String... roles) {
    return sign(key, issuer, AUDIENCE, List.of(roles));
  }

  /** A token signed by a key this provider does not publish. */
  public String tokenSignedByAnotherKey(String... roles) {
    return sign(generate("test-key"), issuer(), AUDIENCE, List.of(roles));
  }

  /**
   * A token for the API's audience with these roles, its claims changed first: setting a claim to
   * null removes it (for example {@code c -> c.claim("name", null)}).
   */
  public String tokenWith(UnaryOperator<JWTClaimsSet.Builder> change, String... roles) {
    return sign(key, change.apply(claims(issuer(), AUDIENCE, List.of(roles))).build());
  }

  @Override
  public void close() {
    server.stop();
  }

  private static RSAKey generate(String id) {
    try {
      return new RSAKeyGenerator(2048).keyID(id).generate();
    } catch (JOSEException e) {
      throw new IllegalStateException(e);
    }
  }

  private static String sign(RSAKey key, String issuer, String audience, List<String> roles) {
    return sign(key, claims(issuer, audience, roles).build());
  }

  private static JWTClaimsSet.Builder claims(String issuer, String audience, List<String> roles) {
    Instant now = Instant.now();
    return new JWTClaimsSet.Builder()
        .issuer(issuer)
        .subject("user-1")
        .audience(audience)
        .claim("name", "Test Person")
        .claim("roles", roles)
        .issueTime(Date.from(now))
        .expirationTime(Date.from(now.plusSeconds(600)));
  }

  private static String sign(RSAKey key, JWTClaimsSet claims) {
    SignedJWT jwt =
        new SignedJWT(
            new JWSHeader.Builder(JWSAlgorithm.RS256)
                .keyID(key.getKeyID())
                .type(JOSEObjectType.JWT)
                .build(),
            claims);
    try {
      jwt.sign(new RSASSASigner(key));
    } catch (JOSEException e) {
      throw new IllegalStateException(e);
    }
    return jwt.serialize();
  }
}
