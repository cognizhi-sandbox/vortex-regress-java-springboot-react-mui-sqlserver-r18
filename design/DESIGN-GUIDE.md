<!-- Published by Vortex from the project's Design Reference, version 1. Edit it in the Design Workbench. -->

# Design guide: Modern SaaS

## Layout

- A left rail of 240px for navigation and a content area with a 24px gutter.
- Pages open with a title, a one-line description and the primary action at the right.
- Dense is fine: lists and tables use 40px rows.

## Navigation

- Left rail grouped by job (Workspace, Delivery, Admin). The current item is filled.
- Breadcrumbs above the title on any page more than one level deep.

## Typography

- Sans family for the interface, mono for ids, code and numbers in tables.
- Body 14px, labels 12px, page titles 24px semibold.

## Colour

- A brand colour for primary actions and selection. Status colours (success, warning, danger,
  info) only for state, always with a text label.

- Light and dark themes share the same tokens; never hard-code a colour in a component.

## Spacing

- A 4px base. Use 8, 12, 16, 24 and 32. Cards pad 16px.

## Components

- Primary, secondary and ghost buttons. Destructive actions are red and ask to confirm.
- Cards with a 1px border and 8px radius, a soft shadow on hover only.
- Status badges are pills with a dot and a label. Empty states say what to do next.

## Tables and forms

- Sticky header, sortable columns marked by a chevron, row actions in a trailing menu.
- Forms in two columns on wide screens, one on narrow. Inline validation under the field.

## Language and tone

- Direct and friendly. Name the object ("Delete project"), not "Are you sure?".
- Numbers carry units and a thousands separator.

## Accessibility

- WCAG AA contrast in both themes. Focus rings of 2px in the brand colour.
- Every icon-only button has an accessible name.
