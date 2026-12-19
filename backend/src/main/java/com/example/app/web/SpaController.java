package com.example.app.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Serves the frontend's index.html for a client route, so a deep link such as /users/1 loads
 * the app. The production image puts the built frontend under static/; in development Vite
 * serves it instead. A path with a dot is a file and is left to the static handler, and so is
 * everything under assets/, where Vite writes the built scripts and styles: the first segment of
 * /assets/index-x.js has no dot, and a controller mapping is matched before the static handler, so
 * without the exclusion the page's own script is answered with index.html and the page is blank.
 */
@Controller
public class SpaController {

  @GetMapping({"/", "/{first:^(?!api$|actuator$|v3$|swagger-ui$|assets$)[^.]*}/**"})
  public String index() {
    return "forward:/index.html";
  }
}
