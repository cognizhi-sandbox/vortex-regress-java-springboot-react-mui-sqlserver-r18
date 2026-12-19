import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router";

import { SignInProvider } from "./auth/session";
import { AppShell } from "./components/AppShell";
import { retryUnlessRefused, type AuthConfig } from "./lib/api";
import { AccountPage } from "./pages/AccountPage";
import { HomePage } from "./pages/HomePage";
import { theme } from "./theme";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: retryUnlessRefused } },
});

const router = createBrowserRouter(
  [
    {
      element: <AppShell />,
      children: [
        { path: "/", element: <HomePage /> },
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
