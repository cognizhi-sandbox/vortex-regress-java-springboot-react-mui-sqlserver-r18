# Design

The frontend uses MUI for every component. Its look comes from one file, `design/tokens.mui.json`:
the palette, type and shape that `frontend/src/theme.ts` turns into the MUI theme. A design system
changes the look by replacing that file, not the components.

- Never write a colour, a font size or a radius in a component: use the theme (`color="primary"`,
  `variant="h2"`, `sx={{ borderRadius: 1 }}`).
- Lists of records use MUI X Data Grid; charts use MUI X Charts.
- Forms use React Hook Form with a Zod schema.
