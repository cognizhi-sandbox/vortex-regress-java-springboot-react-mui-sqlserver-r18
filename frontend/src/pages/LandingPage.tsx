import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import MuiLink from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { Link } from "react-router";

import { PRIMARY_AREAS } from "../components/GlobalNavigation";

const DESCRIPTIONS: Record<(typeof PRIMARY_AREAS)[number]["to"], string> = {
  "/record":
    "Log the hours you worked on a date, with a short note. Hours from more than 0 up to 24; no future dates.",
  "/review":
    "See your entries newest first in a sortable table, and your total hours per day in a chart that marks public holidays.",
};

/** The root page: what the product is for, and a link to every primary area. */
export function LandingPage() {
  return (
    <>
      <Typography variant="h1" sx={{ fontSize: 24, fontWeight: 600 }}>
        Time entries
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
        Record the hours you worked and review them in one place.
      </Typography>
      <div
        style={{
          display: "grid",
          gap: 16,
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
        }}
      >
        {PRIMARY_AREAS.map((area) => (
          <Card key={area.to} variant="outlined">
            <CardContent>
              <Typography variant="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
                <MuiLink component={Link} to={area.to} underline="hover" color="inherit">
                  {area.label}
                </MuiLink>
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {DESCRIPTIONS[area.to]}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
