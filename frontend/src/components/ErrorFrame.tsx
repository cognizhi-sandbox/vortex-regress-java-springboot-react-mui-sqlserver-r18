import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";

/** The shared frame for a page whose data failed to load, with a way to try again. */
export function ErrorFrame({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Try again
        </Button>
      }
    >
      {message}
    </Alert>
  );
}
