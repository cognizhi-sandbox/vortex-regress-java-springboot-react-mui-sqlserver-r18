import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

/** The shared frame for a page whose data failed to load, with a way to try again. */
export function ErrorFrame({
  message,
  detail = "Something went wrong on our side. Your saved data is safe — try again in a moment.",
  requestId,
  onRetry,
}: {
  message: string;
  detail?: string;
  requestId?: string;
  onRetry: () => void;
}) {
  return (
    <Box
      role="alert"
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
        <Typography variant="h2" sx={{ fontSize: 16, fontWeight: 600, mb: 0.5 }}>
          {message}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {detail}
        </Typography>
        <Button variant="contained" onClick={onRetry}>
          Try again
        </Button>
        {requestId && (
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 2 }}>
            Request ID {requestId}
          </Typography>
        )}
      </Box>
    </Box>
  );
}
