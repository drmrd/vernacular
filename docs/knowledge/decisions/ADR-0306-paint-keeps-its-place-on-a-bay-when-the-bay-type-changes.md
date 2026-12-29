---
slug: decisions/ADR-0306-paint-keeps-its-place-on-a-bay-when-the-bay-type-changes
title: 'ADR-0306: Paint keeps its place on a bay when the bay type changes'
type: decision
tags: [bay-windows, paint, commands, undo, inspector, accessibility]
related:
  [
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0121-opening-type-conversion-resets-type-defining-dimensions,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0280-a-bay-window-is-a-hosted-element-kind-whose-facets-are-derived-as-walls-and-openings,
    decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing,
    decisions/ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story,
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-bay-and-bow-windows.md,
    docs/plans/2026-12-24-keep-paint-on-its-bay-facet.md,
    core/bay/bay-facet-paint.ts,
    core/bay/convert-bay-type.ts,
    core/commands/handlers/bay-command-handlers.ts,
    editor/elements/bay/bay-inspector.tsx,
  ]
status: current
updated: 2026-12-29
---

# ADR-0306: Paint keeps its place on a bay when the bay type changes

## Status

Accepted on 24 December 2026 for issue #1730. The plan is
`docs/plans/2026-12-24-keep-paint-on-its-bay-facet.md`. This record adds a rule to
[[ADR-0280-a-bay-window-is-a-hosted-element-kind-whose-facets-are-derived-as-walls-and-openings]].

## Context

A facet of a bay has the wall id `bay:<bay id>:facet:<n>`, where `n` counts from the end nearer the
start of the host wall. Its paint is stored under that id. ADR-0280 says that the id is stable only
while the bay keeps its facet count.

A canted bay and a box bay have three facets, and a bow has three to nine. When a type change alters
the count, the command drops the paint of every facet past the new count and leaves the rest under
its old number. A bow of five facets with paint on the first, middle, and last then becomes a box bay
whose middle paint sits on an end facet. The paint of the last facet is lost, and the editor says
nothing.

Facet windows do not have this fault on a type change. A change to or from a bow gives every facet
the default window, and a change between a canted and a box bay keeps all three.

## Decision

1. **A bay has two end facets and a front.** The end facets are the first and the last. The front is
   every facet between them: one facet on a canted or box bay, one to seven on a bow.

2. **On a type change, paint goes to the same place on the new bay.** The first facet gives its paint
   to the first and the last to the last. Each facet of the new front takes the paint of the old front
   facet that lies at its middle, with both fronts divided into equal parts. A bow of five gives a box
   bay the paint of its first, middle, and last facet. A canted bay that becomes a bow of five has
   the paint of its front on all three middle facets, since one painted front should not come back
   with two bare facets.

3. **A middle that falls between two facets takes the one nearer the start of the host wall, unless
   that one is bare.** This happens on a bow with an even count. The front of a box bay made from a
   bow of six takes facet 2, or facet 3 where facet 2 has no paint (counting from 0).

4. **The two faces of a facet are treated apart.** The inner face can keep its paint where the outer
   face has none. The treatment moves whole, so a pattern or an image keeps its scale, turn, and
   tint. A type change between two bays of three facets does not touch the paint.

5. **Paint with no place left is removed, and the inspector says so.** Under the Type field a hint
   with the `status` role reads "The paint of 2 facets was removed because the bay has fewer facets
   now." or, for one, "The paint of 1 facet was removed because the bay has fewer facets now." The
   hint goes away at the next change of the bay, undo and redo included, and when the bay is
   deselected.

6. **Only paint that the same part of the bay no longer shows is counted.** When a bow with one color
   on its whole front becomes a box bay, the front still has that color, so nothing is said. When a
   bow has cream beside a sage middle, the two cream facets are counted, even if the ends are cream.
   Facets are counted, not faces.

7. **The command moves the paint.** `floor/set-bay-type` changes the type and the paint together, so
   one undo step brings both back. The count for the message comes from the same core functions, read
   before the command is sent, so the message and the result cannot disagree.

8. **Paint does not move where two bays share one id.** A damaged file can hold such a pair, and both
   bays then read the same paint entries. Moving them for one bay would repaint the other. The rule
   from before stays there: an entry goes only when neither bay has the facet. The inspector says
   nothing in this case.

Paint keys keep their form. There is no new field and no schema revision.

## Alternatives considered

- **Refusing the change, or asking first.** The change is easy to undo, and a dialog would interrupt
  a user who is trying types to see which one fits the house.
- **Storing paint by part of the bay instead of by facet number.** A key such as "front" would hold
  through every change, but it could not give the facets of a bow different finishes, and every
  reader of wall face keys would need a second form. It would also need a migration.
- **Remembering the removed paint in case the user changes back.** Undo does this already. Hidden
  paint in the file would come back at a moment the user does not expect.
- **Giving the front the paint that most of its facets have.** This would keep more paint when the
  middle is bare, but it is harder to predict than reading the middle.
- **Mixing or splitting the front by length.** The facets of a bow are equal, so equal parts are the
  same as equal lengths.
- **A toast.** The other inspectors put such a notice beside the field that caused it. A toast sits
  away from the field and can go before it is read.

## Consequences

- A change from a canted bay to a bow and back keeps the look of the bay. The way from a bow to a box
  bay and back does not, because a front of one facet cannot hold several finishes. The message covers
  that step, and undo restores it.
- The front of a new bow made from a painted bay has one paint entry for each facet, so the user can
  repaint them one at a time.
- A redo removes the paint again without a message. The message answers a choice in the Type field.

## Known limits

- Changing the number of facets of a bow in the inspector still follows the old rule: paint stays with
  the facet number, and the paint of a lost facet goes without a message. The facet windows stay by
  number there too, so moving the paint alone would part a facet's paint from its window. Both should
  move together in a change of their own. The functions of this record take two facet counts and can
  serve it.
- When the front of a bay may stand out of parallel (#1725), it is still one facet between two ends, so
  this rule holds unchanged.
- A finish region can list single wall faces, and a facet of a bay among them
  ([[ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story]]).
  Such a region keeps the facet number through a change of type, so it can end on another part of
  the bay than the paint does. A region on every face of a room or a story covers the new facets at
  once. "An area" lists the facets among the walls of a room or a story, so a user can choose one.
  After a type change that alters the facet count, the user chooses the walls of such an area again.
  To move them with the paint, the command needs a rule for one listed facet that becomes several,
  and one for the outlines and the ceiling points, which each name one facet.

## References

- Issue #1730
- `docs/specs/2026-12-18-bay-and-bow-windows.md`, sections 4.2 and 9.2
