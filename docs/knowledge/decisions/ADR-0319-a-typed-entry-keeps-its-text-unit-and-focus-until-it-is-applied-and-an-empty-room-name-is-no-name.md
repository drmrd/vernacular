---
slug: decisions/ADR-0319-a-typed-entry-keeps-its-text-unit-and-focus-until-it-is-applied-and-an-empty-room-name-is-no-name
title: 'ADR-0319: A typed entry keeps its text, unit, and focus until it is applied, and an empty room name is no name'
type: decision
tags: [inspector, editor, units, undo, rooms, room-identity, commands, accessibility]
related:
  [
    decisions/ADR-0294-a-measure-field-of-the-inspector-applies-its-value-after-a-pause-in-typing-as-one-edit-of-that-field,
    decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing,
    decisions/ADR-0203-room-records-bind-to-rooms-by-wall-faces-and-an-anchor,
    decisions/ADR-0190-strict-check-refuses-and-two-classes-of-repair,
    decisions/ADR-0179-domain-rules-in-command-handlers,
  ]
sourceFiles:
  [
    core/units/parse-length.ts,
    core/commands/same-content.ts,
    core/commands/handlers/room-commands.ts,
    core/topology/room-records.ts,
    core/topology/rooms.ts,
    editor/plan/angles.ts,
    editor/plan/angle-field.tsx,
    editor/plan/length-field.tsx,
    editor/plan/use-length-entry.ts,
    editor/plan/furniture-inspector.tsx,
    editor/plan/opening-inspector.tsx,
    editor/plan/plan-view.tsx,
    editor/plan/use-opening-resizing.ts,
    editor/plan/room-name-editor.tsx,
    editor/plan/room-sub-purpose-editor.tsx,
    editor/elements/pitch-entry.ts,
    editor/elements/use-following-text.ts,
    editor/metadata/site-editor.tsx,
    editor/shell/tool-rail.tsx,
  ]
status: current
updated: 2026-12-27
---

# ADR-0319: A typed entry keeps its text, unit, and focus until it is applied, and an empty room name is no name

## Status

Current. It adds to
[[ADR-0294-a-measure-field-of-the-inspector-applies-its-value-after-a-pause-in-typing-as-one-edit-of-that-field]]
for the fields that apply their value at Enter or blur, and to the binding rule of
[[ADR-0203-room-records-bind-to-rooms-by-wall-faces-and-an-anchor]]. The build plan is
`docs/plans/2026-12-24-read-typed-values-as-meant.md`.

## Context

A search for defects found eleven ways in which a typed value was stored wrong, or lost with no
message. Two were plain misreadings: the angle of a furniture piece went to the project in radians
although the project keeps it in degrees, and `6'-8"` was read as 5 ft 4 in. The others came from a
few habits of the editor.

- Several inspectors had the stored value in the React key of their fields. A commit changed the key,
  so the field was built again. The picked unit went back to the default and the focus fell to the
  page. With the focus on the page, Backspace deletes the selected element.
- A press on the unit buttons set a flag that told the next blur to send nothing. The flag stayed set
  when the press picked no unit, and a unit that was picked dropped the typed value.
- Number inputs of the browser were controlled by a number. A lone minus sign has no number, so the
  text was replaced while the user typed it.
- The plan acts when the pointer goes down, which is before the focused field gets its blur. A press
  that placed or selected something took the field away with its text.
- An empty room name was stored as a name. The record that held it could win the room from a record
  with a real name when two rooms were merged.

## Decision

1. **An angle field speaks degrees to the user and radians to its caller.** A caller whose element
   stores degrees converts at the field, through one shared function that rounds the result to nine
   decimals, so 30 is stored as 30 and not as 29.999999999999996. Furniture stores degrees. Nothing
   changes the angles already stored: a turn of 1.5708 that a user meant as 90 looks the same as a
   turn of 1.5708 degrees. The field now shows such a piece at 1.57, which is how the plan has drawn
   it all along.

2. **A hyphen between feet and inches separates them.** `6'-8"`, `6' - 8 1/2"`, and `6 ft-8 in` are
   lengths of 6 ft 8 in or a little more. A minus sign counts only in front of the whole length, and
   a second one there makes the text unreadable. A decimal may start with its point, in lengths and
   in roof pitches.

3. **No key holds a value that the field can change.** A field follows its stored value, and a new key
   means another element. This goes for the fields of openings, walls, rooms, furniture, and the
   site. Enter leaves the focus and the picked unit where they are.

4. **Picking a unit keeps an entry that is not applied yet.** The number is written again in the new
   unit and still waits for Enter or blur. If the user changes nothing more, the exact length that
   was typed is applied, not the rounded text. That also holds after several units in a row, and
   when the rounded text looks the same as the stored value. An unreadable text goes back to the
   stored value, as before. A press on or beside the unit buttons leaves the focus in the field. A
   live field keeps the rule of ADR-0294: the press ends its edit.

5. **The degree fields of the site hold text.** Latitude and longitude are read when they are applied,
   and a text that is no number stays, marked, with a sentence that says what to type. North bearing
   uses the angle field of the inspector. The arrow keys no longer step these three values.

6. **A press on the plan ends the edit of the focused field first.** The value goes to the element it
   was typed for, and the undo step comes before the step of the press. This holds for each tool and
   each kind of element, because the plan does it once, before any tool sees the press. A drag that
   begins with this press starts from the element with its new value, so a drag of one side of a
   window leaves the other side where the typed width put it. The 3D view selects and places when
   the pointer goes up, after the blur, so it needs nothing.

7. **Escape gives back the stored value.** ADR-0294 has this for live fields. The other text fields of
   the inspector and the site ignored Escape, and after decision 6 a user needs a way to drop an
   entry.

8. **An empty room name is no name.** So is a name of spaces only. Clearing the name removes it from
   the record, and a record with nothing else in it is removed. The Name fields send nothing when the
   text was not edited.

9. **A stored record that holds only an empty name gives way.** Such records are in files that exist.
   They bind after every other record, and a reader shows the room as one without a name. No file is
   changed when it is opened, and there is no schema step: a new version would lock older builds out
   of the file for a value that a reader can simply skip. The mark is a stored name with no text in
   it. A record with no field at all, or one whose name was cleared, does not give way, because it
   may be kept for a reason of its own.

10. **A key with the value undefined counts as an absent key** when a dispatch compares the document
    before and after. Clearing a field that is already empty then changes nothing, adds no undo step,
    and leaves redo alone. In a list, undefined still counts as an item.

## Alternatives considered

- **Commit a field when it is unmounted.** The element would get its value, but after the press had
  placed the next one, so undo would take the steps back in the wrong order. It could not tell a
  press from a removal of the element either. Rejected.
- **Apply the typed value as soon as a unit is picked.** A user who types 2, sees that the unit is
  wrong, and picks another one would store a length on the way. Rejected.
- **Turn small furniture angles into degrees when a file is opened.** A guess about user data. Angles
  typed by hand are the only wrong ones, and a turn of one or two degrees is possible. Rejected.
- **Clear the undefined key in the room commands.** It would correct five commands and leave the
  comparison wrong for the next one. Rejected.
- **Make these fields live.** This is issue #1761. It would not help the Name fields, and decisions 3
  and 4 are needed until then.

## Consequences

- A new inspector field has to follow its value, with `useFollowingText` or one of the shared fields.
  A key is no way to refresh it.
- A refused value stays in its field when another value of the same element changes. The remount used
  to wipe it.
- A coordinate can be typed key by key with a minus sign in every browser.
- A user of the arrow keys in the site fields loses the stepping.

## Known limits

- A furniture angle stored wrong before this change has to be typed again.
- `6'-8` with no inch mark stays unreadable, because a live field treats it as half typed.
- Typographic marks for feet and inches are not read.
- No one has tried decision 6 on a touch screen, where the press now also closes the keyboard.

## Update (2026-12-27): a fraction without an inch mark

The parser took a number without a unit only as a plain decimal. In a field set to inches, `4 1/2`
was unreadable, and a live field that had already applied the `4` kept 4 inches. With inches as the
assumed unit, a fraction without a mark now reads as the same text with an inch mark: `4 1/2` and
`4-1/2` are 114.3 mm, `1/2` is 12.7 mm, and a leading minus applies to the whole length.

Only inches are written this way. A bare fraction stays unreadable when the assumed unit is another
one, or when there is none. The parser also still refuses `4 1`, a denominator of 0, and a second
minus sign. `6'-8` keeps the limit named above, because its feet are a unit and its inches still wait
for their mark.

A live field stores the `4` while the user types on, and `4 1/` changes nothing. The finished text then
replaces the 4 in the same undo step.

## References

- `docs/plans/2026-12-24-read-typed-values-as-meant.md`
- `docs/specs/2026-06-10-vernacular-floor-plan-format.md`, section 4.1, RoomRecord.
- `docs/specs/2026-11-18-geometric-kernel-and-first-arc-wall.md`, section 5.6, point 3.
- Issues #1439, #1684, #1761, and #1786.
