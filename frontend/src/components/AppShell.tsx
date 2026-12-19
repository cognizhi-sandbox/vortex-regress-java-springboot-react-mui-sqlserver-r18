import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import { NavLink, Outlet } from "react-router";

import { useSignIn } from "../auth/session";
import { GlobalNavigation, PRODUCT_NAME } from "./GlobalNavigation";

/** The layout every page sits in: global navigation, header, the page's content and footer. */
export function AppShell() {
  const signIn = useSignIn();
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <GlobalNavigation />
      <Box
        sx={{
          ml: { md: "240px" },
          minHeight: { md: "100vh" },
          display: "flex",
          flexDirection: "column",
        }}
      >
        <AppBar
          component="header"
          position="static"
          color="inherit"
          elevation={0}
          sx={{ bgcolor: "background.paper", borderBottom: 1, borderColor: "divider" }}
        >
          <Toolbar
            sx={{ gap: 1, justifyContent: { xs: "space-between", md: "flex-end" }, minHeight: 56 }}
          >
            <Typography sx={{ display: { md: "none" }, fontWeight: 700, fontSize: 16 }}>
              {PRODUCT_NAME}
            </Typography>
            <Button component={NavLink} to="/account" color="inherit">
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
        <Box component="main" sx={{ flex: 1, p: { xs: 2, md: "24px 32px" } }}>
          <Outlet />
        </Box>
        <Box
          component="footer"
          sx={{
            borderTop: 1,
            borderColor: "divider",
            bgcolor: "background.paper",
            px: { xs: 2, md: 4 },
            py: 1.75,
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <Typography variant="caption" color="text.secondary">
            {PRODUCT_NAME}
          </Typography>
          {signIn.enabled && signIn.isSignedIn && (
            <Typography variant="caption" color="text.secondary">
              Signed in with Microsoft Entra ID
            </Typography>
          )}
        </Box>
      </Box>
    </Box>
  );
}
