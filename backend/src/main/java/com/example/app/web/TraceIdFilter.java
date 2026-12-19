package com.example.app.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Gives every request a trace identifier and puts it on each log line written while the request
 * is served (`trace.id` in the JSON line), so the lines of one request are found together. It is
 * the caller's W3C `traceparent` trace id when one is sent, else a new one, and is answered in the
 * `X-Trace-Id` header. It runs first, so a refused request's lines carry it too.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class TraceIdFilter extends OncePerRequestFilter {

  static final String MDC_KEY = "trace.id";
  static final String HEADER = "X-Trace-Id";

  private static final Pattern TRACEPARENT =
      Pattern.compile("^[0-9a-f]{2}-([0-9a-f]{32})-[0-9a-f]{16}-[0-9a-f]{2}$");
  private static final String NO_TRACE = "0".repeat(32);

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    String id = traceIdOf(request.getHeader("traceparent"));
    MDC.put(MDC_KEY, id);
    response.setHeader(HEADER, id);
    try {
      chain.doFilter(request, response);
    } finally {
      MDC.remove(MDC_KEY);
    }
  }

  /** The trace id of a valid `traceparent` header, or a new one. */
  static String traceIdOf(String traceparent) {
    if (traceparent != null) {
      Matcher m = TRACEPARENT.matcher(traceparent.trim());
      if (m.matches() && !m.group(1).equals(NO_TRACE)) {
        return m.group(1);
      }
    }
    return UUID.randomUUID().toString().replace("-", "");
  }
}
