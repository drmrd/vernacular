---
slug: decisions/ADR-0304-no-chosen-period-is-stored-as-unknown-and-the-inspector-sets-the-period-of-the-project-and-of-a-floor
title: 'ADR-0304: No chosen period is stored as unknown, and the inspector sets the period of the project and of a floor'
type: decision
tags:
  [
    period,
    registries,
    presets,
    inspector,
    tool-rail,
    roofs,
    porches,
    stories,
    commands,
    file-format,
  ]
related:
  [
    decisions/ADR-0006-registry-pattern,
    decisions/ADR-0046-period-style-and-room-purpose-registries,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0264-an-element-kind-has-an-editor-entry-and-the-inspector-looks-it-up,
    decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing,
    decisions/ADR-0287-the-porch-tool-draws-a-rectangle-against-the-house-and-add-steps-arms-a-second-porch-tool,
    decisions/ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below,
  ]
sourceFiles:
  [
    docs/plans/2026-12-24-choose-the-building-period.md,
    core/registries/periods.ts,
    core/architecture-era/resolve-period.ts,
    core/commands/handlers/project-command-handlers.ts,
    core/porch/porch-placement.ts,
    core/roof/floor-story-cover.ts,
    app/create-initial-project.ts,
    editor/shell/inspector.tsx,
    editor/shell/floor-heights-section.tsx,
    editor/shell/tool-rail.tsx,
    editor/plan/room-period-editor.tsx,
    editor/elements/room/room-inspector.tsx,
    editor/metadata/period-field.tsx,
    editor/shell/period-section.tsx,
  ]
status: current
updated: 2026-12-29
---

# ADR-0304: No chosen period is stored as unknown, and the inspector sets the period of the project and of a floor

## Status

Accepted. The plan is `docs/plans/2026-12-24-choose-the-building-period.md`. It covers issue #1702.
This record adds to ADR-0046, which made the period registry and the commands.

## Context

A project stores a period, and a floor or a room can store its own (ADR-0046). The effective period
of a floor picks the starting values of a new porch, a new roof, a change of roof shape, and a new
box gutter. The commands `setProjectPeriod` and `setFloorPeriod` exist, but no control calls them.
A room does have a "Period" select, and it changes only the tag of the room.

`createInitialProject` stores `modern`, which is not in the registry. Each preset lookup falls back
to its `unknown` entry, so every porch drawn in a new project gets the fallback: a shed roof on
square columns. Every project made in the app so far holds that name.

The registry has an entry `unknown`, labeled "Unknown", with the range "Unknown". Every preset
registry has an entry for it too. `meta.period` is required in the published schema.

Issue #1702 says that stairs read the period. In the code they do not.

## Decision

1. **The id `unknown` means that no period is given, and its label is "Not set".** The registry entry
   keeps its id and loses its range, because "Unknown, Unknown" told nobody anything. The constant
   `UNSET_PERIOD` names the id. The same label shows wherever the value shows, so one stored value
   never has two names. A house whose date nobody knows uses it too: the starting values are the same.

2. **A new project starts with no period.** `createInitialProject` stores `unknown`. Its porches and
   roofs start as they do today. The app cannot tell when a house was built, and a guess such as
   Victorian would give every new porch round columns before the user had said anything.

3. **The schema does not change.** `meta.period` stays a required string, and `unknown` is a valid
   value in every published revision. No migration runs. An older version of the app opens a new
   project and gives it the same starting values.

4. **With nothing selected, the inspector has a group "Building period".** It stands under "Floor
   heights" and above the hint that nothing is selected. "Project period" sets the project, and
   "Floor period" sets the active floor. A project with no floors has only the first. The active
   floor already keeps its heights in this place (ADR-0295, decision 17), and a room keeps its period
   in the inspector. Side by side, the two selects show what the floor inherits. The group is also on
   screen when a new project opens, which is when the choice does the most. The rail keeps the
   period as the subtitle under the project name, and it shows no subtitle while no period is set.

5. **A floor or a room that has no period of its own says what it inherits.** The first choice reads
   "Inherit (Victorian)". "Inherit" is the word the room select already uses. For a floor the name
   in parentheses is the period of the project. For a room it is the effective period of its floor.
   After it come the dated periods. Only the project offers "Not set". Beside "Inherit (Victorian)"
   it would read as "this floor has no period of its own", which is what "Inherit" means, and it would
   do the opposite: it would store `unknown` as an override, and a porch on that floor of a Victorian
   house would get a shed roof on square columns. On a room it would change nothing that shows. If a
   floor or a room already stores `unknown`, the select shows "Not set", selected, below the other
   choices, until the user picks another.

6. **Each choice shows its years**, as in "Victorian, c. 1837-1901", in the form of the rail
   subtitle. People often know the year of an old house and not the name of its period.

7. **A stored period that is not in the registry stays until the user picks another.** The select
   shows it as "Unknown (modern)", selected, below the other choices, as every list does
   (ADR-0328, decision 10). It read "modern (not listed)" at first. Opening and saving a file does
   not touch it. After another choice it leaves the list, and undo brings it back. This holds
   for the project, a floor, and a room. The room select used to show "Inherit" for such a value,
   which was wrong. No migration rewrites `modern`: the app cannot know whether a person or an
   earlier version of the app put it in the file.

8. **A change of period changes no element.** Porches and roofs hold the values they were made with.
   A line under "Project period" says so. The next press on a roof shape in an inspector, or the next
   gutter, does start from the new period, as it does now.

9. **Each choice is one command and one undo step.** The two commands of ADR-0046 are enough.

## Not built yet

- The project and a floor also have a style in the file and commands to set it, with no control.
  Nothing reads the style of a floor, so a control would have no effect today.
- Stairs, doors, windows, and chimneys have no starting values by period.

## Alternatives considered

- **Make `meta.period` optional and leave it out for "Not set".** This is a cleaner model on paper.
  A reader of schema version 19 requires the field, so it would refuse the file, and the change
  would need version 20 and a migration. Nothing in the app would work differently. Rejected.
- **Offer both "Not set" and "Unknown".** The two would need two stored values with the same effect.
  Rejected.
- **Offer "Not set" on a floor and a room as well.** It would let a user say that the date of one
  floor is not known while the project has a period. Few would read it that way beside "Inherit".
  Rejected.
- **Put the project period in the rail.** The Site section there also holds facts about the whole
  project. But it is far down the rail, and the floor select in the inspector would name an
  inherited period that is set on the other side of the window. Rejected.
- **Put it in the settings dialog.** Those settings belong to the browser and not to the project.
  Rejected.
- **Replace the subtitle in the rail with a select.** The block names the project and holds no
  controls. The floor would still need a place of its own. Rejected.

## Consequences

- The style registry also has an entry "Unknown", and its label stays. The room inspector
  offers "Unknown" as a style and no longer as a period. A room that stores the period `unknown`
  shows "Not set" in its period select until the user picks another.
- A floor or a room cannot be set to "Not set" in the app. It can follow a project that is not set, and
  then reads "Inherit (Not set)".
- A project made before this change shows "Unknown (modern)" until the user picks a period.
- The inspector with nothing selected is taller by one group.
- A new entry in the period registry appears in all three selects. The preset registries already
  have tests that ask for an entry for each period.
