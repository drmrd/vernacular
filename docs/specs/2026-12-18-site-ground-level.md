# Set the ground level of the site

Date: 2026-12-18
Status: proposed
Issue: #1419, a sub-issue of #79 (porches). #1420 to #1424 build ground that varies along the
building on top of it.
Decision records: none new. This follows ADR-0131 (the ground plane sits at the grade datum),
ADR-0138 (`Site.gradeElevation`), ADR-0048 (site metadata and the site commands), and ADR-0108
(length rules live in core commands).
Plan: `docs/plans/2026-12-18-site-ground-level.md`.

## 1. Purpose

A document can already store a ground level. `Site.gradeElevation` holds it in millimeters,
measured from the level of floor zero, and `resolveGradeElevation(site)` returns 0 when it is
absent. The 3D ground plane, the underground filter of the whole-building view, the porch
levels, the chimney base, and the front direction all read it. But no command writes it and no
field shows it. A user who wants a first floor that stands above the ground has to edit the plan
file by hand.

This work adds the two commands and the field. A user can then lower the ground under a raised
first floor, and the porch steps, the porch piers, the chimney base, and the 3D ground plane
follow on their own.

## 2. What exists and what this adds

| Piece                                                          | State     |
| -------------------------------------------------------------- | --------- |
| `Site.gradeElevation` in the model and in schema 13 and later  | exists    |
| `resolveGradeElevation(site)` and `DEFAULT_GRADE_ELEVATION_MM` | exists    |
| Readers: ground plane, underground filter, porch, chimney      | exist     |
| A command that sets the ground level                           | this work |
| A command that clears it                                       | this work |
| A "Ground level" field in the Site panel                       | this work |
| An optional clear action on `LengthField`                      | this work |

The schema does not change. A file saved before this work opens as before.

## 3. The commands

`site/set-grade-elevation` stores a ground level on the site and keeps the other site fields.
Its one parameter is the level in millimeters. The level may be negative (ground below floor
zero, the common case for a raised first floor), zero, or positive.

One rule guards it: the level must be a finite number no more than 100 m from floor zero. A
value that is not a number, an infinite value, or a value past 100 m either way is refused with
a `RuleError` and the sentence "The ground level must be a number within 100 m of floor zero."
The document stays as it was. The 100 m limit is the length ceiling of `MAX_LENGTH_MM`, which
every other length rule already uses.

`site/clear-grade-elevation` removes the stored level, so the site returns to the default of
floor zero. It removes the key rather than storing `undefined`, because the project compiles
with `exactOptionalPropertyTypes`. A site with no stored level is left as it is, and a project
with no site keeps none.

Each command is one undo step. Neither merges with the command before it, since the field sends
one command per commit and a typed value is not a drag.

Both commands reassign the whole `site` slice, as the other site commands do, so the capture of
the inverse records the change and undo restores the earlier site, including an absent one.

## 4. The field

The Site panel of the tool rail gains a field labeled "Ground level", after the timezone. It is
the shared `LengthField`, so it reads and writes in the units of the project: meters by default
in a metric project, feet in an imperial one, with the same entry-unit picker as every other
length field. It shows the resolved level, so a site with no stored level shows 0.

Under the field, a note reads "Measured from the level of floor zero. Below it is negative." The
field announces the note as its description.

The field commits as the other length fields do:

- Enter commits the typed value. Blur commits it when the user edited it.
- An untouched field sends nothing when focus passes through it.
- Enter followed by blur sends one command, not two.
- A refused value keeps the typed text, marks the field invalid, and shows the rule's sentence
  in place of the note.

Clearing the field and committing it (Enter, or blur after the edit) sends the clear command.
The field then shows 0. To allow this, `LengthField` takes an optional `onClear` callback. A
field that passes one treats an empty entry as a request to clear. A field that passes none
keeps today's behavior, where an empty entry is refused with the hint on accepted formats.

`SiteEditor` takes the unit system of the project as a new required prop, `units`. The tool rail
passes `project.meta.units`.

## 5. What the readers do

Nothing in the readers changes. Each reads the resolved level already:

- The 3D ground plane sits at the level, and the live view refreshes it when the level changes.
- The whole-building view hides a floor whose elevation is below the level.
- A porch's aprons and piers reach down to the level, and the count of step risers follows the
  height of the deck above it. A deck at or below the level has no risers.
- A chimney whose base floor is the lowest floor starts at the lower of that floor and the level.

A cross-layer test pins these through the commands and the memoized scene-graph deriver, so a
cache that misses the level would show up there.

## 6. Out of scope

- Ground that varies along the building: slopes, steps, and walk-out basements. #1418 designs
  it, and #1420 to #1424 build it. `Site.gradeElevation` stays the base level there.
- Ground levels written on the printed plan.
- A ground level per floor or per building. The level belongs to the site (ADR-0138).

## 7. Choices and the options not taken

1. Two commands, not one with an optional value. A set command with a missing value would need
   `undefined` or `null` in its parameters. Two commands keep each one plain and match the pair
   of main-entrance commands.
2. An empty field clears. The issue asks that clearing the field return the site to the
   default. The other option was a "Use floor zero" button beside the field, the way "Use wall
   height" sits beside the plate height. A cleared level and a level of 0 draw the same, so a
   button would add a control for a difference the user cannot see.
3. A 100 m limit on top of the finite rule. The issue asks only for the finite rule. The limit
   catches a slip of the unit, such as -900 typed as millimeters into a field set to meters, and
   matches every other length rule.
4. The field sits in the Site panel with the location, north, and timezone, because the level
   belongs to the site. A floor inspector would suggest it belongs to one floor.
