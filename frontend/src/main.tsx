import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import { loadAuthConfig } from "./lib/api";

const element = document.getElementById("root");
if (!element) throw new Error("index.html has no #root element");
const root = createRoot(element);

// The sign-in settings come from the backend, so one build serves every environment.
loadAuthConfig().then(
  (signIn) =>
    root.render(
      <StrictMode>
        <App signIn={signIn} />
      </StrictMode>,
    ),
  (err: unknown) => {
    element.textContent = err instanceof Error ? err.message : String(err);
  },
);
