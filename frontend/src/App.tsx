import Button from "@mui/material/Button";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, Link, RouterProvider } from "react-router";

import { SignInProvider } from "./auth/session";
import { AppShell } from "./components/AppShell";
import { retryUnlessRefused, type AuthConfig } from "./lib/api";
import { AccountPage } from "./pages/AccountPage";
import { LandingPage } from "./pages/LandingPage";
import { PrimaryAreaPage } from "./pages/PrimaryAreaPage";
import { theme } from "./theme";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: retryUnlessRefused } },
});

const router = createBrowserRouter(
  [
    {
      element: <AppShell />,
      children: [
        { path: "/", element: <LandingPage /> },
        {
          path: "/record",
          element: (
            <PrimaryAreaPage
              title="Record a time entry"
              description="Log the hours you worked on a date, with a short note."
              message="No entries yet — record your first one"
            />
          ),
        },
        {
          path: "/review",
          element: (
            <PrimaryAreaPage
              title="Review entries"
              description="Your time entries, newest first, and your total hours per day."
              message="No entries yet — record your first one"
              action={
                <Button component={Link} to="/record" variant="contained">
                  Record a time entry
                </Button>
              }
            />
          ),
        },
        { path: "/account", element: <AccountPage /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL },
);

export function App({ signIn }: { signIn: AuthConfig }) {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <SignInProvider config={signIn}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </SignInProvider>
    </ThemeProvider>
  );
}
