import Alert from "@mui/material/Alert";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";

import { RequireSignIn } from "../auth/RequireSignIn";
import { fetchMe } from "../lib/api";

function Me() {
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  if (me.isPending) return <CircularProgress size={24} aria-label="Loading your account" />;
  if (me.isError) return <Alert severity="error">{me.error.message}</Alert>;
  return (
    <>
      <Typography variant="h2">{me.data.name}</Typography>
      <Stack direction="row" spacing={1} sx={{ mt: 2 }} aria-label="Your roles">
        {me.data.roles.length === 0 && <Typography color="text.secondary">No roles</Typography>}
        {me.data.roles.map((role) => (
          <Chip key={role} label={role} />
        ))}
      </Stack>
    </>
  );
}

/** The signed-in user and their roles, as the API sees them. */
export function AccountPage() {
  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Typography variant="h1" gutterBottom>
        Your account
      </Typography>
      <Card variant="outlined">
        <CardContent>
          <RequireSignIn>
            <Me />
          </RequireSignIn>
        </CardContent>
      </Card>
    </Container>
  );
}
