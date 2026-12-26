---
slug: decisions/ADR-0294-a-measure-field-of-the-inspector-applies-its-value-after-a-pause-in-typing-as-one-edit-of-that-field
title: 'ADR-0294: A measure field of the inspector applies its value after a pause in typing, as one edit of that field'
type: decision
tags: [inspector, transactions, undo, editor, accessibility, roofs, porches, chimneys, beforeunload]
related:
  [
    decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing,
    decisions/ADR-0104-unsaved-changes-guard-and-dirty-state-model,
    decisions/ADR-0177-open-transactions-for-changes-in-progress,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0289-a-selected-element-shows-the-handles-its-element-editor-defines,
    decisions/ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below,
    decisions/ADR-0319-a-typed-entry-keeps-its-text-unit-and-focus-until-it-is-applied-and-an-empty-room-name-is-no-name,
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-command-layer.md,
    editor/plan/use-live-edit.ts,
    editor/plan/use-live-entry.ts,
    editor/plan/use-length-entry.ts,
    editor/plan/length-field.tsx,
    editor/plan/angle-field.tsx,
    editor/plan/drag-transaction.ts,
    editor/elements/pitch-field.tsx,
    editor/elements/plate-height-field.tsx,
    editor/elements/chimney/chimney-inspector.tsx,
    editor/elements/roof/roof-inspector.tsx,
    editor/elements/roof/roof-gutter-fields.tsx,
    editor/elements/porch/porch-inspector.tsx,
    editor/shell/floor-heights-section.tsx,
    app/use-before-unload-guard.ts,
  ]
status: current
updated: 2026-12-25
---

# ADR-0294: A measure field of the inspector applies its value after a pause in typing, as one edit of that field

## Status

Current. Built for issue #1723. It fills in decision 8 of
[[ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing]], which says that a
live field opens a transaction and leaves the rest to the first field that needs one. Section 9.6 of
the command layer specification points here.

## Context

Inspector fields applied a value at Enter or when the field lost focus. To find the overhang that
looks right, a user typed a number, pressed Enter, looked, and typed again, with one undo step for
each try. Plan drags already show their change in every view through an open transaction
([[ADR-0177-open-transactions-for-changes-in-progress]]), and a typed value can use the same one.

A typed value differs from a drag in two ways. Most of the texts on the way to a number are numbers
too: typing 2400 passes 2, 24, and 240. A porch with its largest spacing at 2 mm would get about
3000 columns on a 6 m side, so a number that nobody meant could freeze the editor. A drag also has a
release, while a field can be left through Enter, a click elsewhere, a change of the selection, or, on a
touch screen, a second field with no blur of the first.

## Decision

1. **A value is applied when the typing pauses.** The field's own parser decides whether a text is a
   value, and there is no second grammar for live texts. The value that stands after 300 ms goes to
   the project, or at once on Enter or blur. A half-typed text ("3.", an empty field, `5' 6`) changes
   nothing and shows no message until Enter or blur. Text inside an input method composition waits
   for the composition to end. The 300 ms is a guess. Nobody has measured it, neither for comfort nor
   against the cost of a 3D rebuild.

2. **Each field holds its own edit.** The first applied value opens a transaction, and each later one
   replaces its content. `LiveLengthField`, `LivePitchField`, `LiveAngleField`, and
   `LivePlateHeightField` call `useLiveEdit` themselves and hand their owner an `apply` function in
   place of `dispatch`. The owner builds the command and sends it through `apply`. Two fields never
   share a transaction: when a second field applies its first value, the session commits the open edit
   of the first, as decision 6 of ADR-0282 says, and the user gets two undo steps.

3. **Enter, blur, a press on the unit picker, and an unmount end the edit as one undo step.** Escape
   discards it and shows the value from before the edit. An unmount commits because a change of the
   selection can take the field away before it reports a blur. When another write or an undo has ended
   the edit, the field sends nothing again, and the next typed value starts a new edit.

4. **A refused value shows its reason and leaves the edit open.** The project keeps the last accepted
   value. After a pause the rule's sentence stands under the field with the `status` role, so a screen
   reader waits for the typing. At Enter the same sentence has the `alert` role, because the user
   asked for a result. A blur with refused or unreadable text commits the last accepted value. The
   field never clamps and holds no copy of a rule. An angle field that is not live, such as a side
   angle of a bay, also shows a refusal under itself, at Enter or blur and with the `alert` role.

5. **The text stays as typed until the edit ends.** It does not follow the stored value in between.
   Otherwise "2.0" would turn into "2" and nobody could type "2.05".

6. **The shown text stands for the stored number.** A field rounds what it shows: 804.8 mm shows as
   0.805 m. When the text is again exactly what the field showed for the value from before the edit,
   that value comes back and not the 805 mm that the text reads as. If it is the stored value already,
   nothing is sent. This holds for length fields that are not live as well. Three of those show a
   default while nothing is stored: the ceiling height of a room, the ground level of the site, and the
   projection of an opening. Enter over the untouched text used to store that default as the element's
   own value. Now it stores nothing, and the element keeps following the default.

   Note, 2026-12-24: a stored value can come back from the project slightly off. A story height is the
   difference of two elevations, so its last digits can change. The field used to take that for a
   write from elsewhere and forgot the value from before the edit. A live field now counts a stored
   value within 1e-9 of the one it sent as the same value. The number has no unit, because the field
   holds millimeters, radians, or a pitch. It covers rounding only, and a real change from elsewhere
   still counts.

7. **The measures of a roof, a porch, and a chimney are live.** For a roof that includes the width and
   depth of its box gutters, in the fields that all gutters share and in the fields of one side.
   Buttons, choices, and checkboxes dispatch as before. The fields of bays, stairs, openings, walls,
   rooms, furniture, and the site still apply their value at Enter or blur.

   Note, 2026-12-24: the ceiling height and the story height of a floor are live too. They stand in the
   inspector while nothing is selected
   ([[ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below]]).

   Note, 2026-12-24: [[ADR-0319-a-typed-entry-keeps-its-text-unit-and-focus-until-it-is-applied-and-an-empty-room-name-is-no-name]]
   says how the fields that still apply at Enter or blur keep an entry: a picked unit does not drop it,
   Escape gives back the stored value, and a press on the plan applies it first.

   Note, 2026-12-25: the opacity slider of an underlay uses `useLiveEdit` too, so one drag is one undo
   step. It has no typed text to wait for and applies each value at once, with no pause. The edit is
   committed on the native `change` event, on blur, and on unmount.

8. **The browser asks before the page is left while a change in progress is open.** The plan shows the
   typed value, but no save writes an open transaction (ADR-0282, decision 5), so a reload before Enter
   would drop it without a word. The leave warning of
   [[ADR-0104-unsaved-changes-guard-and-dirty-state-model]] now stands in that case too. It ends
   nothing: a user who stays goes on with the same edit. A user who leaves anyway loses the value, as
   with any change whose save has not finished. A plan drag is a change in progress as well, so a reload
   during a drag asks the same question.

## Alternatives considered

- **Apply every readable value at once.** It needs no timer. It also builds the porch with 3000
  columns, and it shows refusals for numbers that the user is only passing through: a main pitch of 35
  starts with 3, which the roof rules refuse under an upper pitch of 20. Rejected.
- **A lowest value for each field.** It would copy the rules into the editor, and 0 is a valid overhang
  and deck drop. "0.5" on the way to "0.55" would still be applied. Rejected.
- **One edit for the whole inspector.** The first design had this, with one `useLiveEdit` call in each
  inspector. A trial on the chimney showed the fault: with no blur between two fields, the first value
  of the second one replaced the content of the shared transaction, and the width typed a moment
  before was gone. Rejected.
- **A transaction in React context that `dispatch` finds by itself.** A reader of a field could not
  see whether a call commits or only shows a value. Rejected.
- **Commit the edit as the page is left.** The save would come too late. It takes several steps, and an
  unloading page does not wait for them: in Chromium and Firefox, even a width committed with Enter
  right before a reload was gone afterwards. The commit would also have to raise the leave warning
  within the same event, and in Chromium the warning did not come. Rejected.
- **An alert for each refused value.** It would interrupt the user in the middle of a number. Rejected.

## Consequences

- An owner cannot forget to end an edit, because the field that opens it also ends it.
- A part of an inspector with a live field needs an `EditorSessionProvider`, in tests and stories too.
- A typed value costs one rebuild of the 3D view for each pause. The field adds no pacing of its own.
  That stays with the scene view work (#689).
- In a focused field Ctrl+Z or Cmd+Z is the text undo of the browser. The live value follows the text,
  and the undo history of the project is left alone.

## Known limits

- The fields named in decision 7 as not live need a follow-up. A bay field builds its command from the
  live bay, so its result would depend on the values it passed through. It has to build from the bay as
  it was before the edit.
- A length field that is not live shows a refusal with no `status` or `alert` role.
- A plate height that follows the walls becomes a set height once another height was applied, even if
  the user types the wall height again before Enter. Escape or "Use wall height" gives the link back.
- A value typed less than 300 ms before the field is taken away with no blur is lost. It was never
  shown.
- A page that goes to the background with no blur of the field keeps the edit open, and nothing saves
  it. If the browser then discards the page, the value is lost. A phone that switches to another app
  could do this. Nobody has tried it on a device.
- On a touch screen, an undo in the middle of an edit leaves the typed text in the field until the next
  blur. By the code, a drag on the plan that starts within the pause becomes two undo steps. Nobody has
  tried that on a device.
- A side gutter takes the exact size of another gutter when the typed one rounds to it. The field then
  treats that size as the value from before the edit, so the first text typed again reads as its
  rounded number. Escape still gives back the exact one.
- No field changes its value by dragging or with the arrow keys.
- Nobody has checked with a screen reader how the `status` message is read.

## References

- `docs/specs/2026-12-18-command-layer.md`, section 9.6.
- [[ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing]], decisions 6 to 8.
- [[ADR-0104-unsaved-changes-guard-and-dirty-state-model]]
- [[ADR-0177-open-transactions-for-changes-in-progress]]
- [[ADR-0179-domain-rules-in-command-handlers]]
- [[ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below]]
- Issues #1723, #1735, #689, and #1740.
