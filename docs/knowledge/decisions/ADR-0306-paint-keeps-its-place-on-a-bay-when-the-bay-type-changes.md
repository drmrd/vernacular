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
    docs/plans/2026-12-24-keep-a-finish-area-on-its-side-of-a-bay.md,
    docs/plans/2026-12-24-keep-a-ceiling-panel-when-a-bay-gets-fewer-sides.md,
    core/bay/bay-facet-place.ts,
    core/bay/bay-facet-paint.ts,
    core/bay/bay-facet-areas.ts,
    core/bay/convert-bay-type.ts,
    core/commands/handlers/bay-command-handlers.ts,
    editor/elements/bay/bay-inspector.tsx,
    editor/elements/bay/use-bay-type-change.ts,
  ]
status: current
updated: 2026-12-29
---

# ADR-0306: Paint keeps its place on a bay when the bay type changes

## Status

Accepted on 24 December 2026 for issue #1730. The plan is
`docs/plans/2026-12-24-keep-paint-on-its-bay-facet.md`. Decision 9, about finish areas, was added on
29 December 2026, with the plan `docs/plans/2026-12-24-keep-a-finish-area-on-its-side-of-a-bay.md`.
Its rule for the corners of a ceiling outline and its count under the Type field have the plan
`docs/plans/2026-12-24-keep-a-ceiling-panel-when-a-bay-gets-fewer-sides.md`.
This record adds a rule to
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

9. **A finish area goes where the paint goes.** A finish region
   ([[ADR-0326-a-finish-region-is-a-record-with-anchored-parts-that-lies-over-the-finishes-of-a-room-or-of-the-outside-of-a-story]])
   can name a facet as one of its walls. The command that changes the facets rewrites those names by
   the rule that it uses for the paint: decisions 2 and 3 on a type change, the facet number on a
   change of the number of facets. One undo step brings back the bay, the paint, and the areas.
   - In a list of chosen walls, a facet counts as painted when the list names that side of it. An old
     front that becomes three facets is listed three times. When facets fall together into one,
     the new facet takes one of them, with every stretch that the list has on that side of it. A
     stretch with typed ends keeps each distance and the end it is measured from, on every facet that
     takes it. The derivation cuts it off at the end of a shorter facet.
   - In a list of walls left out, a new facet is left out when every old facet at its place was. So an
     area on "All walls" and one on "Chosen walls" that cover the same sides still do after the
     change. A facet that the bay gains is covered by "All walls" and is not added to "Chosen walls".
   - A shape on a wall and a point on a ceiling name one facet, so they go to one. When the old facet
     becomes several, that is the middle one, or of two middle ones the one nearer the start of the
     host wall.
   - A facet with no place on the new bay leaves the list. If the list has nothing else, or the part
     is a shape or a line across a ceiling, the part names the first facet number that the bay does
     not have. The inspector then says that the part is on a wall that is not there, and the user
     picks another. A later change of the bay never gives such a part a facet.
   - A corner of a ceiling outline that has no place leaves the outline, as long as three or more
     corners stay. The panel of a room with a bow of five has a corner on each facet, and on a box
     bay it is drawn through the corners of the first, middle, and last. A corner that names a facet
     lost in an earlier change has no place either, so it leaves by the same rule, also when the bay
     gains facets. Where fewer than three would stay, no corner leaves. Those with no place name the
     first facet number that the bay does not have, and the inspector offers another wall for each of
     them.
   - The hint of decision 5 also counts the areas that the change leaves with no drawn part. It reads
     "1 finish area is no longer drawn because the bay has fewer facets now." With lost paint it stays
     one sentence: "The paint of 2 facets was removed and 1 finish area is no longer drawn because the
     bay has fewer facets now." An area is counted with or without a finish, and in any room or
     outdoors. One that still has a drawn part is not counted. Its own inspector names the lost part.
   - Nothing else about the area changes: its id, name, scope, finish, extensions, its place in the
     list, and the number, order, and kinds of its parts.
   - Where two bays share one id, no area changes, for the reason in decision 8, and the hint counts
     none. No area changes either when the bay has as many facets as before, even if a list names a
     facet that is not there.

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
- **Taking an area away when its last facet goes.** The paint of a lost facet goes, but an area also
  holds a name, heights, and drawn corners. The inspector can already show a part whose wall is gone,
  so the user loses none of that.
- **Keeping a ceiling outline whole when one corner has no place.** One such corner stops the whole
  outline, so a single choice in the Type field would take the finish off a ceiling.
- **Drawing an outline without its lost corners and leaving them stored.** The stored corners could
  not come back by themselves, because a name past the last facet never gets a facet again. The list
  of corners would show places that the drawing does not have.
- **Leaving an area on the facet number it had.** On a bow of five that becomes a box bay, an area on
  the second facet would land on the front, where the paint of that facet does not go.
- **A toast.** The other inspectors put such a notice beside the field that caused it. A toast sits
  away from the field and can go before it is read.

## Consequences

- A change from a canted bay to a bow and back keeps the look of the bay. The way from a bow to a box
  bay and back does not, because a front of one facet cannot hold several finishes. The message covers
  that step, and undo restores it.
- The front of a new bow made from a painted bay has one paint entry for each facet, so the user can
  repaint them one at a time.
- Deleting a bay, or its host wall, removes the paint of the facets and leaves the areas as they are.
  An area that names a deleted wall is kept (ADR-0326, decision 5), and the id of a deleted bay is not
  used again, so the area cannot land on another side.
- A corner that leaves a ceiling outline does not come back with the facets. A panel on a bow of five
  that becomes a box bay and then a bow again is drawn with corners on three of the five facets. Undo
  brings back all of them. The inspector says nothing about such a corner, because the panel is still
  there.
- A redo removes the paint again without a message. The message answers a choice in the Type field.

## Known limits

- Changing the number of facets of a bow in the inspector still follows the old rule: paint and areas
  stay with the facet number, and the paint of a lost facet goes without a message. A shape on such a
  facet stops being drawn without one too, because that field has no hint. The facet windows stay by
  number there as well, so moving the paint alone would part a facet's paint from its window. All
  three should move together in a change of their own. The functions of this record take two facet
  counts and can serve it.
- The rule for corners counts them and does not look at the shape. Three corners that stay on one line
  bound nothing. The inspector then says that the shape crosses itself, and the hint under the Type
  field does not count it. The panel that the inspector offers did not do this for any bow of three to
  nine facets, in three sizes, on any change to fewer facets.
- When the front of a bay may stand out of parallel (#1725), it is still one facet between two ends, so
  this rule holds unchanged.

## References

- Issue #1730
- `docs/specs/2026-12-18-bay-and-bow-windows.md`, sections 4.2 and 9.2
