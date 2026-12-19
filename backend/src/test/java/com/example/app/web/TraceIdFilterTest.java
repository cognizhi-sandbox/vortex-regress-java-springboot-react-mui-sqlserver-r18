package com.example.app.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class TraceIdFilterTest {

  private static final String CALLER = "4bf92f3577b34da6a3ce929d0e0e4736";

  /** The trace id the log lines carried while the request was served, and the response. */
  private static String[] serve(String traceparent) throws Exception {
    MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/hello");
    if (traceparent != null) {
      request.addHeader("traceparent", traceparent);
    }
    MockHttpServletResponse response = new MockHttpServletResponse();
    String[] seen = new String[1];
    new TraceIdFilter().doFilter(request, response, (rq, rs) -> seen[0] = MDC.get(TraceIdFilter.MDC_KEY));
    return new String[] {seen[0], response.getHeader(TraceIdFilter.HEADER)};
  }

  @Test
  void usesTheCallersTraceId() throws Exception {
    String[] r = serve("00-" + CALLER + "-00f067aa0ba902b7-01");
    assertThat(r[0]).isEqualTo(CALLER);
    assertThat(r[1]).isEqualTo(CALLER);
    assertThat(MDC.get(TraceIdFilter.MDC_KEY)).isNull();
  }

  @Test
  void makesOneWhenNoneIsSent() throws Exception {
    String[] r = serve(null);
    assertThat(r[0]).matches("[0-9a-f]{32}");
    assertThat(r[1]).isEqualTo(r[0]);
    assertThat(serve(null)[0]).isNotEqualTo(r[0]);
  }

  @Test
  void makesOneForAMalformedOrEmptyTraceparent() throws Exception {
    assertThat(serve("00-" + CALLER + "-short-01")[0]).isNotEqualTo(CALLER).matches("[0-9a-f]{32}");
    assertThat(serve("00-" + "0".repeat(32) + "-00f067aa0ba902b7-01")[0])
        .isNotEqualTo("0".repeat(32))
        .matches("[0-9a-f]{32}");
  }
}
