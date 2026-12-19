import Alert from "@mui/material/Alert";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";

import { fetchUser } from "../lib/api";

export function HomePage() {
  const user = useQuery({ queryKey: ["user", 1], queryFn: () => fetchUser(1) });
  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Typography variant="h1" gutterBottom>
        Hello, world
      </Typography>
      <Card variant="outlined">
        <CardContent>
          {user.isPending && <CircularProgress size={24} aria-label="Loading the user" />}
          {user.isError && <Alert severity="error">{user.error.message}</Alert>}
          {user.isSuccess && (
            <>
              <Typography variant="h2">{user.data.name}</Typography>
              <Typography variant="body2" color="text.secondary">
                {user.data.email}
              </Typography>
            </>
          )}
        </CardContent>
      </Card>
    </Container>
  );
}
