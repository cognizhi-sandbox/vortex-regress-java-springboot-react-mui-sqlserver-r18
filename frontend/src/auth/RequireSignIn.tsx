import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

import { useSignIn } from "./session";

/** Shows its children to a signed-in user, and a way to sign in to anyone else. */
export function RequireSignIn({ children }: { children: ReactNode }) {
  const signIn = useSignIn();
  if (!signIn.enabled) {
    return <Alert severity="warning">Sign-in is not set up for this environment.</Alert>;
  }
  if (signIn.isLoading) return <CircularProgress size={24} aria-label="Signing in" />;
  if (signIn.error !== null || !signIn.isSignedIn) {
    return (
      <Stack spacing={2} sx={{ alignItems: "flex-start" }}>
        {signIn.error !== null && <Alert severity="error">Sign-in failed: {signIn.error}</Alert>}
        <Typography>Sign in to see this page.</Typography>
        <Button variant="contained" onClick={signIn.signIn}>
          Sign in
        </Button>
      </Stack>
    );
  }
  return children;
}
