import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import { NavLink, Outlet } from "react-router";

import { useSignIn } from "../auth/session";

/** The bar every page sits under: the app's name, its pages and the account button. */
export function AppShell() {
  const signIn = useSignIn();
  return (
    <>
      <AppBar position="static" color="default" elevation={0}>
        <Toolbar sx={{ gap: 1 }}>
          <Typography variant="h6" component="span" sx={{ flexGrow: 1 }}>
            {document.title}
          </Typography>
          <Button component={NavLink} to="/">
            Home
          </Button>
          <Button component={NavLink} to="/account">
            Account
          </Button>
          {signIn.enabled && signIn.isSignedIn && (
            <Button onClick={signIn.signOut}>Sign out</Button>
          )}
          {signIn.enabled && !signIn.isSignedIn && !signIn.isLoading && (
            <Button variant="contained" onClick={signIn.signIn}>
              Sign in
            </Button>
          )}
        </Toolbar>
      </AppBar>
      <Box component="main">
        <Outlet />
      </Box>
    </>
  );
}
