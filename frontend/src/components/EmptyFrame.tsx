import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

/** The shared frame for a page with nothing to show. */
export function EmptyFrame({
  title,
  message,
  action,
}: {
  title?: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <Box
      sx={{
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        bgcolor: "background.paper",
        minHeight: 320,
        display: "grid",
        placeItems: "center",
        p: 3,
        textAlign: "center",
      }}
    >
      <Box>
        {title && (
          <Typography variant="h2" sx={{ fontSize: 16, mb: 0.5 }}>
            {title}
          </Typography>
        )}
        <Typography color="text.secondary" sx={{ mb: action ? 2 : 0 }}>
          {message}
        </Typography>
        {action}
      </Box>
    </Box>
  );
}
