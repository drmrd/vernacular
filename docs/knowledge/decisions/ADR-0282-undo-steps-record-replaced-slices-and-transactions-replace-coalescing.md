---
slug: decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing
title: 'ADR-0282: Undo steps record replaced slices, and transactions replace coalescing'
type: decision
tags: [commands, undo, transactions, validation, session, architecture]
related:
  [
    decisions/ADR-0005-command-pattern-framework-captured-inverse,
    decisions/ADR-0060-immediate-commit-wall-drawing,
    decisions/ADR-0122-opening-edits-clamp-against-neighbors,
    decisions/ADR-0176-commands-as-data-and-session-undo-history,
    decisions/ADR-0177-open-transactions-for-changes-in-progress,
    decisions/ADR-0179-domain-rules-in-command-handlers,
    decisions/ADR-0186-performance-gated-on-counts-and-reported-as-times,
    decisions/ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces,
    decisions/ADR-0275-the-chimney-tool-places-one-stack-per-press-on-the-active-floor,
    decisions/ADR-0294-a-measure-field-of-the-inspector-applies-its-value-after-a-pause-in-typing-as-one-edit-of-that-field,
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-command-layer.md,
    docs/plans/2026-12-18-command-layer.md,
    docs/specs/2026-06-01-vernacular-design.md,
    core/commands/command.ts,
    core/commands/dispatcher.ts,
    core/commands/inverse-capture.ts,
    core/commands/history.ts,
    core/commands/change-set.ts,
    core/commands/changes-between.ts,
    core/commands/same-content.ts,
    session/editor-session/editor-session.ts,
    core/scene/floor-fields.ts,
    core/model/rule-breaks-of.ts,
  ]
status: current
updated: 2026-12-23
---

# ADR-0282: Undo steps record replaced slices, and transactions replace coalescing

## Status

Accepted on 18 December 2026 with the specification `docs/specs/2026-12-18-command-layer.md` and the
plan `docs/plans/2026-12-18-command-layer.md`, for issue #1450. The owner ruled on the eight
decisions in section 19 of the specification the same day, and this record states each ruling.
Seven rulings confirm what was proposed. The eighth does not: a wall run opens no transaction, and
[[ADR-0060-immediate-commit-wall-drawing]] stands as it is. The owner also widened the fifth: the
project enforces every refusal the editor makes, and no tool habit remains. Decision 10 narrows
decisions 2 and 5 of
[[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]]
and the permission that
[[ADR-0275-the-chimney-tool-places-one-stack-per-press-on-the-active-floor]] gives stacks to
overlap. It supersedes neither record as a whole.

It answers the questions that [[ADR-0176-commands-as-data-and-session-undo-history]],
[[ADR-0177-open-transactions-for-changes-in-progress]], and
[[ADR-0179-domain-rules-in-command-handlers]] left to the command-layer specification. It changes
none of their rulings. It keeps the handler convention of
[[ADR-0005-command-pattern-framework-captured-inverse]] and replaces that record's closure inverse
and its `coalesceWith`.

Amended on 20 December 2026, with the specification, where the first text left three things open.
Decision 2 now says when a change set may be empty and what the comparison covers. Decision 3 now
says how a command that writes an equal value is reported. The consequences now say what happens to
a merged history entry that ends where it began, and why the parts of a change set are text. No
ruling changes: an undo step is still the record of replaced slices, the change set is still worked
out by comparison, and identity still decides for elements.

Note of 20 December 2026: decision 13 is reversed. As first accepted, the deriver took each change
set and derived again every node of a floor it named. That rebuilt unchanged nodes and depended on
each caller passing a true change set. A node now depends on exactly the floor fields that its
derivation reads, through `cachedByFloorFields` in `core/scene/floor-fields.ts`. The goal of #676
stands: no node goes stale when a floor field changes.

Note of 22 December 2026: section 9.1 of the specification now lists `commitChangeInProgress` on
the session. The handle calls it when it closes, to end a transaction it does not own. An empty
group sent through `transact` would also commit the open transaction, but only as a side effect
that a reader of the handle could not see. Section 9.4 also said that `canUndo()` is true while a
transaction is open. That was too broad, since a transaction can hold no step, or only steps that
changed nothing. It now says that a held step that changed the document makes `canUndo()` true and
`canRedo()` false, and that otherwise both follow the history. No ruling changes: section 9.4
already said that a close commits the open transaction and that a redo commits it first.

Note of 22 December 2026: the fourth bullet of the gated counts in section 12 of the specification
no longer says that a step redraws the plan with the draw-call counts of `baseline-plan-draw.json`.
That file counts the reference project before any edit, and a wall endpoint or paint edit draws
more than the unedited project does, so the counts could not match. A step now redraws the plan
with the draw calls of the same command made as a committed edit, which still shows that the
transaction adds no draw of its own. No ruling changes, and `plan-draw-counts.test.ts` still gates
the count of the unedited project.

Note of 22 December 2026, for issue #1709: decisions 2 and 3 no longer let identity decide for
elements. As first accepted, an element was unchanged only when it was the same object, and a part
or a floor field was compared one level deep. A handler that built an object again with equal values
therefore reported a change, and 41 of the 92 sample commands added an undo step that did nothing
when they were sent a second time. The comparison now reads content at every depth for elements,
floor fields, and parts. A value that is neither a plain record nor a list is the same only when it
is the same object. This reverses the sentence "identity still decides for elements" in the
amendment of 20 December. The rest stands: an undo step is the record of replaced slices, the
change set is worked out by one comparison, and a command with an empty change set is `unchanged`.

Note of 22 December 2026, for issue #1459: the inspector fields whose commands merged send one
command when the edit is committed, so there was nothing for a field transaction to group, and none
was built. One control does apply its value while it moves: the opacity slider of an underlay. Its
command never merged, so each value it passes through is an undo step, as before. The twelve
command creators that merged have lost `coalesceWith`. Two committed edits in a row are two undo
steps. A run of R turns on a chimney stack is still one undo step, through the same key-run helper
that handle keys use. Fields that apply a value while the user scrubs or types are issue #1723, and
such a field opens a transaction when it is built. The older specifications that described a merge
are reworded to match. A key run that comes back to where it began also leaves nothing to redo: it
takes back its own step and then calls `forgetUndone`, which section 9.1 of the specification now
lists on the session, while an ordinary undo keeps its redo.

Note of 23 December 2026, for issues #1461 and #1722: the handlers now enforce `opening/no-overlap`
and `opening/host-wall`. The overlap rule covers the bays drawn on the wall as well as the openings,
since the editor already kept openings out of both. It judges a new opening and a new position or
width, and nothing else. An opening in a stored overlap can still change its height, its swing, or
its type. This is how decision 11 applies to openings. A command that changes or removes an opening
that its floor does not hold is refused with `opening/not-on-floor`. Before, it did nothing and said
nothing. Marking a main entrance that does not exist still changes nothing, as
[[ADR-0204-the-main-entrance-and-the-view-from-the-front]] decided.

Second note of 23 December 2026, for issue #1462: a width typed for an opening slides the opening when
it does not fit around the center ([[ADR-0122-opening-edits-clamp-against-neighbors]]). The editor
works out the position with a function in `core/` and sends it with the width in one command, as
decision 8 has fields do. The handlers still refuse a break and move nothing. The narrowest width rule
words its sentence from the project: it gives the width in the unit of the project, and on a wall
shorter than any opening it says that the wall is too short. The rule is still
`opening/minimum-width`.

Note of 23 December 2026, for issue #1723: the measure fields of a roof, a porch, and a chimney now
apply their value while the user types.
[[ADR-0294-a-measure-field-of-the-inspector-applies-its-value-after-a-pause-in-typing-as-one-edit-of-that-field]]
says when a typed text is applied and what ends an edit. Each field holds its own transaction, so
decision 6 applies between two fields: the first value of the second one commits the edit of the
first. This closes the first known limit below for those fields. The other inspector fields still
send one command when the edit is committed, and the opacity slider still makes one undo step for
each value. No ruling changes.

Third note of 23 December 2026, for issue #1648: this is how the report of decision 11 was built. No
ruling changes.

- `ruleBreaksOf` in `core/model/rule-breaks-of.ts` calls the functions that the handlers refuse by, so
  each rule is decided in one place. The checks that stood inside handlers moved to rule files in
  `core/`.
- Each break has the rule, the sentence that a refused command shows, and the elements at fault. A
  function that checks several things names only the first one that fails. Two things that overlap
  give one break for each pair, with both elements. A break on a floor, a name, or the site names no
  element.
- A bow with no stored facet count is judged by the count it is drawn with. The commands still refuse
  such a bow.
- The list describes the project when it opens, and no edit changes it. A restored copy gets its own
  list and its own notice.
- The handlers accept some edits that break a rule somewhere else. Removing an upper floor leaves a
  stair with no floor above it, and a thicker wall can leave its bay with no room. The next open
  lists these.

The report has two known limits. A check that fails without naming a rule, as for a chimney on a
floor that is gone, gives no break and does not stop the open. The app shows only the number of
breaks until #1766 adds a list that leads to each element.

## Context

The refactor round decided that commands and undo steps become data, that each command reports a
change set, that a change in progress runs in a transaction, and that handlers enforce the domain
rules. Three records hold those decisions. Each left part of the design open:

- ADR-0176: "How handlers produce the data (recorded patches, or a comparison of the slices they
  replaced) is left to the command-layer specification."
- ADR-0177: "`coalesceWith` probably has no remaining use. The command-layer specification decides."
  It also leaves the names and signatures of the transaction open.
- ADR-0179: "The command-layer specification decides whether anything is repaired" when a stored
  document breaks a rule.

The session layer specification adds a condition from the owner (section 5.12, rule 5): the form of
inverse data and change sets must not rule out one project in two windows, or editing by more than
one person.

The code at `e98dea8ab` has 89 registered commands in 20 handler files. Every handler assigns whole
top-level slices of the project and mutates nothing in place, and a recording proxy on the project
root notes the prior value of each key a handler assigns. That record lives in a closure. Redo runs
the command again. A command that changes nothing still adds a history entry and clears the redo
stack. Ten commands merge into the previous history entry through `coalesceWith`.

## Decision

1. **An undo step is the record of the slices a command replaced.** For each top-level key a
   handler assigns or deletes, the history entry holds the value before and the value after, as
   data. Undo assigns the values before. Redo assigns the values after and does not run the handler
   again, so undo followed by redo gives the same document, object for object. The recording proxy
   already gathers the values before; it now returns the record. No handler changes.

2. **The change set is worked out by comparison.** One function in `core/` compares the replaced
   slices, before against after, and lists the created, changed, and removed elements as element
   references, the floors that changed, and the other top-level parts whose content changed.
   Elements are compared by id, content, and place: an element is unchanged only when it holds the
   same content at every depth, in the same list, at the same place among the elements that both
   documents hold. A floor is changed when a field of its own differs in content at any depth or
   when its place among the floors differs.
   Handlers declare nothing. Each element kind names the list that stores its elements, so the
   comparison keeps no list of kinds, and whatever no kind names is compared as a field of its floor
   or as a part of the project. The change set is therefore empty only when the two documents hold
   the same content, and that is what allows the dispatcher to discard a command that reports
   nothing. The change set names stored things only: a room is derived and has no entry.

3. **`dispatch` returns an outcome with three cases.** `applied` carries the change set. `unchanged`
   means the command was valid and its change set is empty: the slices it replaced are put back, no
   history entry is added, the redo stack is kept, and no subscriber is told. Elements, floor
   fields, and parts are compared by content at every depth, so a command that writes the values a
   thing already has is `unchanged`, whether or not its handler built new objects. `rejected`
   carries the broken rule. `undo` and `redo` return the same type. A program fault is not an
   outcome; it is reverted and thrown as before.

4. **The command map is composed from the handler files.** Each handler file declares the part of
   the map it owns, one interface joins the parts, and a command is a union with one member for
   each type, so the type narrows the parameters. Creators make every new id and handlers make
   none, so a command replayed on a copy of a document gives the same document.

5. **Transactions apply to the live document, and the session keeps the committed one.**
   `beginTransaction(description)` returns a handle with `dispatch` (add a step), `replace` (make
   these commands the whole content), `commit`, `discard`, and `isOpen`. `transact(description,
commands)` applies a group as one undo step or not at all. Views keep reading `getProject`;
   everything that saves, exports, or records reads `getCommittedProject`. Subscribers receive what
   changed in each of the two documents, and autosave and the unsaved-changes mark act only on a
   change to the committed one.

6. **Another write commits the open transaction first.** A plain dispatch, a second transaction,
   undo, redo, and closing the handle each commit the open transaction and then do what was asked.
   Undo therefore removes the change in progress, and redo brings it back. Autosave on its timer
   never ends a transaction and never writes one.

7. **A step that breaks a rule is refused and the transaction stays open** with what it held.
   `replace` and `transact` are all or nothing.

8. **`coalesceWith` is removed.** A field that applies its value while the user scrubs or types
   opens a transaction, replaces its content on each change, commits on blur, Enter, or release,
   and discards on Escape. No field does this today. Fields commit on blur, Enter, or submit and
   send one command, except the opacity slider of an underlay, which sends one for each value it
   passes through. The helper for a live field comes with the first field that uses it (#1723).
   `Command` holds no function.

9. **A rejection names its rule.** It carries a rule name of the form `area/rule`, a message a
   field can show as it is, and detail whose type follows from the rule name. Handlers keep
   breaking off by throwing a rule error, and the dispatcher turns it into the outcome.

10. **The project enforces every refusal the editor makes.** A refusal is a project rule when the
    project would be wrong with it broken, however the state got there, and the handlers enforce
    project rules. The twelve refusals in section 10.3 of the specification move into the
    handlers. Four more that only a tool or a field makes today are settled this way:
    - Two roofs on one floor do not have the same footprint (`roof/distinct-footprint`). A roof
      under another roof stays valid, on its own floor or on another. The Roof tool and its cover
      option refuse exactly what this rule refuses. This narrows decisions 2 and 5 of ADR-0274,
      and the owner accepted that.
    - Two chimney stacks that stand on a shared floor may touch and may not overlap
      (`chimney/no-overlap`). The floors a stack stands on are the ones its segments cross. Stacks
      that share no floor may overlap in plan. The rule is enforced on add chimney, set chimney,
      and translate. The Chimney tool's press refusal now follows from it, so the tool keeps no
      test of its own. This narrows ADR-0275, which let two stacks partly overlap and let a move
      or an inspector edit put one on another.
    - The pitch range is already enforced by the roof handlers. The pitch field stops keeping its
      own copy of the comparison and asks the function in `core/` that the handlers use.

11. **A stored document that breaks a rule is reported and not repaired.** Opening lists the breaks
    with their element references and raises one handle notice. Rules are checked only on the value
    a command proposes, so such a document stays editable, and an edit to an offending element must
    leave that element valid. As built on 2026-12-23, an edit that does not make the break worse is
    also applied where the rule can measure it: an opening that reaches past its wall can be made
    narrower in place, one below the narrowest width can be widened by any amount, and two stacks
    that overlap can be edited or moved apart. A feature that proposes fixes and asks the user
    which to apply is later work with its own issue.

12. **A wall run opens no transaction.** Each wall is committed as its own undo entry when it is
    placed, as [[ADR-0060-immediate-commit-wall-drawing]] decided. Undo after a run removes one
    wall at a time, and Backspace during a run stays the guarded undo it is today. Transactions
    carry drags, live fields, and compound actions.

13. **A cached scene node depends on the floor fields it reads.** Each node derivation names the
    fields of its floor that it reads, and the cache compares those fields by value. The deriver
    does not take the change set, and `createSceneGraphDeriver` still returns the derive function.
    This reverses the first text of this decision; see the note of 20 December in the Status
    section.

14. **Design specification section 7.1 is amended.** Its closing paragraph now names the command
    layer specification as the design and says which of its bullets that design replaces. The
    interfaces shown there stay as the record of the original design. The specification is the
    source for the new interfaces, so they are not copied into section 7.1 where they would drift.

## Alternatives considered

For the form of an undo step:

- **Element-level patches as the stored form.** Each entry would list elements added, removed, and
  replaced. It is the form that editing by more than one person needs, since an undo could then
  touch only its own elements. It needs code for each kind to put an element back at its place in
  its list, and a second path for the parts of a project that are not elements. Rejected for now:
  the element-level difference is a pure function of the slice before and the slice after, so it
  can be derived from the history as it stands when it is needed.
- **Each handler declares its patch and its change set.** 89 handlers would each describe their own
  effect, and a wrong description would break undo or leave a cache stale with nothing to catch it.
  Rejected.
- **Path-level patches from a deep draft of the document.** ADR-0005 rejected a deep proxy because
  proxy objects leak into stored state, and a library that avoids the leak is a new dependency for
  a result the root-level record already gives. Rejected.
- **Keep running the handler again on redo.** It works only while every handler gives the same
  result twice. Rejected: the record of values after is already at hand.

For `coalesceWith`:

- **Keep it beside transactions.** The editor would have two ways to group edits, and the one that
  has no end and cannot be canceled would stay in use. Rejected.
- **Keep it for typed text only.** No command uses it for typed text today; text fields commit on
  blur. Rejected as unused.

For another write while a transaction is open:

- **Refuse the other write.** It is the strictest reading of "one transaction at a time". A
  transaction whose owner failed to end it would then block every edit, undo, and save, with no way
  out for the user. Rejected.
- **Discard the open transaction first.** A stray command would silently throw away a drag or a
  field edit in progress. Rejected.
- **Let the other write join the transaction.** Escape would then discard an edit the user made
  elsewhere. Rejected.

For a rejected step:

- **Discard the whole transaction.** A drag that touches an invalid position would snap back to its
  start. Rejected.
- **Check rules only at commit.** The views would show states the document can never hold, and the
  release would then fail. Rejected.

For the refusals the editor makes:

- **Leave four of them to the tools**, as first proposed: the two roof refusals, the chimney
  press, and the pitch range in the field. The owner ruled that the project must enforce each.
  Rejected.
- **Turn the roof refusals into rules as the tools apply them**, so that no roof may lie where
  another roof covers it. A roof under another roof is a valid thing to build, and the test building
  holds one. Rejected.
- **No two chimney stacks with the same footprint (`chimney/distinct-footprint`), with the press
  test kept as a tool habit.** It kept ADR-0275's permission for stacks to overlap. A press is
  inexact, so the footprint rule alone would let a second stack land a few millimeters from the
  first, and only the habit caught that. The owner chose no overlap on shared floors instead:
  overlap almost never makes sense in a building, a compound stack can be drawn as stacks that
  touch, and overlapping solids fight for the same pixels in the 3D view. Rejected.

For a wall run:

- **One transaction for the whole run**, which was first proposed and which #1523 assumed. One undo
  would remove the run, and a run in progress would not be autosaved until it ended. The owner chose
  one undo for each wall. Rejected.
- **Commit each wall and join the run into one undo entry when it ends.** It keeps the autosave of
  each wall and gives one undo for the run, at the price of a history operation that only the wall
  tool uses. Rejected with the same ruling.

For the scene graph caches:

- **A counter for each floor, raised by a change set.** The session would hand each change set to
  the deriver, and every node on a floor named as changed would be derived again. It was built
  first. The opening, furniture, underlay, and dimension nodes read only the floor's id, and the
  stair node reads no floor field, so a rename or an elevation change rebuilt a whole floor of nodes
  whose content had not changed, and the performance gate failed. A node was only as fresh as the
  change set its caller passed. The comparison of the ceiling height could not go, so the branch
  carried both mechanisms. Rejected.
- **Refresh the performance baseline.** It records rebuilds that cannot have changed anything.
  Rejected.
- **Keep a cached node when the newly derived content is equal.** It meets the gate, but it derives
  and compares every node of a changed floor, and it still needs the change set to know when to
  look. Rejected.

For a stored document that breaks a rule:

- **Repair on open.** The application would change a user's plan without being asked, and for an
  overlap there is no single right repair. Rejected.
- **Refuse to open.** ADR-0179 already rules this out.

## Consequences

- No handler is rewritten for data inverses or change sets. The work is in the dispatcher, one
  comparison function, and one field on each kind descriptor.
- A stale id no longer costs an undo step or clears the redo stack.
- A command sent a second time, and a drag or a key run that ends where it began, add no undo step
  and keep the redo stack.
- No history entry has an empty change set. A transaction that ends where it began adds no undo
  step.
- The parts of a change set are top-level keys as text, so the dispatcher's own reader is correct
  for any state and needs no type assertion. A reader of a project asks through `partChanged`, which
  accepts only the names of `ProjectPart`.
- A history entry can be inspected, copied, and logged, which the diagnostic export of design
  specification section 7.6 needs.
- `undo()` and `redo()` return an outcome where they returned a boolean. Their callers move with
  the change.
- Readers of a session split into two groups, and a reader in the wrong group can write a
  half-finished drag to disk. An architecture test holds the split.
- A wall run keeps the history it has today: one undo entry for each wall, saved as it is drawn.
  The wall tool needs nothing from the transaction work.
- The Roof tool refuses less than it did. A rectangle under a roof with a different footprint is
  placed, and a story whose roofs have other footprints can be covered. Decisions 2 and 5 of
  [[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]]
  are narrowed to the new rule, and that record has a dated note.
- The Chimney tool and the chimney edits refuse more than they did. A move or an inspector edit
  that makes two stacks overlap on a shared floor is refused, and a press beside a stack is refused
  when the new stack would cut into it. A compound stack is drawn as stacks that touch.
  [[ADR-0275-the-chimney-tool-places-one-stack-per-press-on-the-active-floor]] has a dated note.
- A stored plan with two roofs on one footprint, or two chimney stacks that overlap on a shared
  floor, is listed when it opens.
- A tool cannot assume that its transaction is still open. The tool host checks before each input
  and cancels the tool when the transaction is gone (ADR-0283). A step sent to a transaction that
  has ended is rejected and changes nothing.
- A tool writes through four calls: `dispatch` for one command, `transact` for a group, and
  `beginTransaction` with `replace` for a drag. A drag replaces the content with its whole change
  on each move and never adds a step, so its history entry holds the commands of the last
  replacement.
- The editor keeps calling the rule functions to clamp and to explain. The handlers are what
  cannot be bypassed.

## Known limits and follow-ups

- No inspector field applies its value while the user types or drags it. Issue #1723 covers that,
  with the field helper that opens the transaction. The opacity slider in the underlay panel does
  apply its value as it moves, with one undo step for each value. It can use the same helper.
- Neither two windows nor editing by more than one person is built. Section 14 of the specification
  shows why this design leaves both open. An identity for each window or person, an order for
  commands from two sources, and merging need their own decision record.
- The 3D view cannot follow a drag at display rate on the reference project: an edit takes 14 to
  27 ms to render against a frame of 8.3 ms. This design keeps the plan from waiting. The cost of
  the 3D update belongs to the scene view work (#689).
- How a rejection and the report on open are shown belongs to #692. Until then the existing inline
  messages and handle notices carry them. Issue #1766 adds the list of what breaks which rule.
- The report on open lists the breaks and offers no fix. The owner wants a later feature that
  proposes fixes for each break and asks the user which to apply, including for an overlap, where
  no single fix is right. It is out of scope here; a follow-up issue is to be filed.
- A stack ends only above the roof over it, so it crosses every floor between its base and that
  roof. Two stacks one above the other nearly always share the upper floor, and a stack that
  narrows above a floor cannot yet be two stacked records. That needs a stack that can end at a
  floor, a model change with its own issue.
- The floors a stack crosses follow the roofs and the floor elevations, and a roof or floor edit
  does not check `chimney/no-overlap`. Such an edit can leave two stacks overlapping on a floor
  they now share, and the report on open lists it.
- Removing a floor checks only for chimneys, and a paste does not check for id collisions. Neither
  is covered by a sub-issue of #686. Each needs an issue.
- The slice patch holds whole slices by reference. A design that sends undo steps between windows
  would send the commands, not the patches.

## References

- `docs/specs/2026-12-18-command-layer.md`.
- `docs/plans/2026-12-18-command-layer.md`.
- `docs/specs/2026-11-14-architecture-refactor-round.md`, sections 5.3, 7, and 8.
- `docs/specs/2026-11-15-session-layer-and-document-identity.md`, section 5.12.
- `docs/specs/2026-06-01-vernacular-design.md`, section 7.1.
- [[ADR-0005-command-pattern-framework-captured-inverse]]
- [[ADR-0060-immediate-commit-wall-drawing]]
- [[ADR-0176-commands-as-data-and-session-undo-history]]
- [[ADR-0177-open-transactions-for-changes-in-progress]]
- [[ADR-0179-domain-rules-in-command-handlers]]
- [[ADR-0186-performance-gated-on-counts-and-reported-as-times]]
- [[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]]
- [[ADR-0275-the-chimney-tool-places-one-stack-per-press-on-the-active-floor]]
- Issue #1450, tracked by #686.
