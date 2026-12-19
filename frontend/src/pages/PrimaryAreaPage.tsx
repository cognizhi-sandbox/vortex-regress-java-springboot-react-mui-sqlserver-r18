import Typography from "@mui/material/Typography";

import type { ReactNode } from "react";

import { EmptyFrame } from "../components/EmptyFrame";

/** A primary area's page until its capability replaces it: the title and the shared empty frame. */
export function PrimaryAreaPage({
  title,
  description,
  message,
  action,
}: {
  title: string;
  description: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <>
      <Typography variant="h1" sx={{ fontSize: 24, fontWeight: 600 }}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
        {description}
      </Typography>
      <EmptyFrame message={message} action={action} />
    </>
  );
}
