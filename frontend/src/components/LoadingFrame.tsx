import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";

/** The shared frame while a page's data is on its way. */
export function LoadingFrame() {
  return (
    <Box sx={{ display: "grid", placeItems: "center", minHeight: 160 }}>
      <CircularProgress size={28} aria-label="Loading" />
    </Box>
  );
}
