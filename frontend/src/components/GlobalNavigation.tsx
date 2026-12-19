import Box from "@mui/material/Box";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import Typography from "@mui/material/Typography";
import { NavLink } from "react-router";

export const PRODUCT_NAME = "Time entries";

/** The primary areas, in menu order. A capability that adds an area adds one entry here. */
export const PRIMARY_AREAS = [
  { to: "/record", label: "Record a time entry" },
  { to: "/review", label: "Review entries" },
] as const;

const ENTRIES = [{ to: "/", label: "Home" }, ...PRIMARY_AREAS];

/** The one navigation: a left rail from the medium breakpoint up, a block above the page below it. */
export function GlobalNavigation() {
  return (
    <Box
      component="aside"
      aria-label="Global navigation"
      sx={{
        width: { xs: "auto", md: 240 },
        flex: "none",
        bgcolor: "background.paper",
        borderRight: { md: 1 },
        borderTop: { xs: 1, md: 0 },
        borderColor: "divider",
        p: { xs: "0 0 4px", md: "16px 12px" },
        position: "fixed",
        inset: { xs: "auto 0 0 0", md: "0 auto 0 0" },
        height: { xs: 68, md: "auto" },
        zIndex: 5,
      }}
    >
      <Box
        sx={{
          display: { xs: "none", md: "flex" },
          alignItems: "center",
          gap: 1.25,
          px: 1,
          height: 40,
          mb: 1,
        }}
      >
        <Box
          sx={{
            width: 32,
            height: 32,
            borderRadius: 1,
            bgcolor: "primary.main",
            color: "primary.contrastText",
            display: "grid",
            placeItems: "center",
          }}
        >
          <Typography sx={{ fontWeight: 700 }}>T</Typography>
        </Box>
        <Typography sx={{ fontWeight: 700, fontSize: 16 }}>{PRODUCT_NAME}</Typography>
      </Box>
      <Typography
        sx={{
          display: { xs: "none", md: "block" },
          fontSize: 12,
          fontWeight: 600,
          color: "text.secondary",
          px: 1.5,
          pt: 2,
          pb: 0.75,
        }}
      >
        Workspace
      </Typography>
      <List
        component="nav"
        disablePadding
        sx={{
          display: "flex",
          flexDirection: { xs: "row", md: "column" },
          height: { xs: "100%", md: "auto" },
        }}
      >
        {ENTRIES.map((entry) => (
          <ListItemButton
            key={entry.to}
            component={NavLink}
            to={entry.to}
            end={entry.to === "/"}
            sx={{
              height: { xs: "auto", md: 40 },
              flex: { xs: 1, md: "none" },
              flexDirection: { xs: "column", md: "row" },
              justifyContent: { xs: "center", md: "flex-start" },
              borderRadius: 1,
              fontWeight: 500,
              fontSize: 14,
              mb: "2px",
              "&.active": { bgcolor: "primary.main", color: "primary.contrastText" },
              "&.active:hover": { bgcolor: "primary.dark" },
              "@media (max-width:899.95px)": {
                borderRadius: 0,
                fontSize: 12,
                fontWeight: 600,
                color: "text.secondary",
                "&.active, &.active:hover": { bgcolor: "transparent", color: "primary.main" },
              },
            }}
          >
            {entry.label}
          </ListItemButton>
        ))}
      </List>
    </Box>
  );
}
