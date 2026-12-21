---
slug: decisions/ADR-0283-a-tool-is-a-state-machine-behind-one-host-and-one-keyboard-router-owns-every-key
title: 'ADR-0283: A tool is a state machine behind one host, and one keyboard router owns every key'
type: decision
tags: [tools, keyboard, input, editor, accessibility, public-beta]
related:
  [
    decisions/ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool,
    decisions/ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys,
    decisions/ADR-0155-keyboard-and-command-model,
    decisions/ADR-0177-open-transactions-for-changes-in-progress,
    decisions/ADR-0243-one-wall-run-shared-by-keyboard-and-pointer,
    decisions/ADR-0050-command-registry-keybindings-and-palette,
    decisions/ADR-0106-modal-focus-trap-and-focus-restore,
    decisions/ADR-0060-immediate-commit-wall-drawing,
    decisions/ADR-0289-a-selected-element-shows-the-handles-its-element-editor-defines,
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-tool-contract-and-keyboard-router.md,
    docs/plans/2026-12-18-tool-contract-and-keyboard-router.md,
    editor/tools/tool-entry.ts,
    editor/plan/wall-tool.ts,
    editor/plan/keyboard-guard.ts,
    editor/plan/plan-gesture.ts,
    editor/plan/use-plan-gesture.ts,
    editor/plan/use-plan-drag.ts,
    editor/plan/drag-threshold.ts,
    editor/plan/compose-pointer-handlers.ts,
    editor/commands/use-keybindings.ts,
  ]
status: current
updated: 2026-12-20
---

# ADR-0283: A tool is a state machine behind one host, and one keyboard router owns every key

## Status

Accepted on 18 December 2026 with the specification
`docs/specs/2026-12-18-tool-contract-and-keyboard-router.md` and its plan, for issue #1512 under
the tool epic #691. The owner ruled on the four decisions in section 12 of the specification the
same day, and this record states each ruling. One of them is about the wall run: it opens no
transaction, and [[ADR-0060-immediate-commit-wall-drawing]] stands as it is.

Issue #1512 asks for decision records for the tool contract and for the router. This one record
holds both, because the two meet in the tool host and neither can be read without the other.

It amends [[ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool]] and
[[ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys]], and it
adds to [[ADR-0155-keyboard-and-command-model]]. The section "What changes in earlier records"
says how.

## Context

ADR-0272 made a tool one entry in a registry, and ADR-0273 gave registered tools one feedback
channel. Both were built ahead of the tool contract, on purpose, so that Roof and Chimney could
ship in today's hook style. Each said that the contract would follow.

The code still has three ways to wire a tool. Seven built-in tools are fixed hooks in the pointer
chain, each gated on the tool id. Three registered tools, Roof, Chimney, and Porch, bring a pointer
hook and a key hook of their own, and the Porch's second tool, Add steps, brings a pointer hook.
Six handle edits sit in the chain ahead of all of them, and the handles that an element editor
defines (ADR-0289) add a seventh. The plan view mounts the built-in hooks and the handle edits
whichever tool is armed, and runs the hooks of a registered tool only while that tool is armed.
About forty comparisons against a tool id literal remain.

Keys have the same shape. Eleven production files add a key listener to the window, the document,
or the body. They stay out of each other's way through target guards, a set of claimed events
that later listeners read, a deferred task for the return to Select, and a focus trap that stops
keys at the body. ADR-0155 gives the order they are meant to follow, a ladder of eight scopes,
but no code holds that ladder.

One tool already has the shape the others need. `editor/plan/wall-tool.ts` is a pure function from a
state and a click to a next state and commands, and ADR-0243 put the pointer and the keys on that
one function. The round specification (section 5.7) asks for that shape for every tool, for one
gesture primitive, and for one router.

## Decision

### The tool contract

1. **A tool is a pure state machine.** `ToolMachine` has `initial`, `step`, `status`, and
   `preview`. `step` takes a state, one input, and a read-only context, and returns the next
   state and a list of effects. A machine imports no React and reads no DOM.
2. **One input vocabulary serves the pointer and the keys.** The inputs are `move`, `press`,
   `drag`, `release`, `double-press`, `leave`, `cancel`, `action`, and `modifiers`, in plan
   millimeters. The host turns arrow keys and Enter into the same `move`, `press`, `drag`, and
   `release` that the pointer sends. A machine has one set of transitions as a result. A tool
   started with the pointer can be finished from the keyboard, and the reverse, and the tool
   writes no keyboard path of its own. The held modifiers ride on every input, so Alt, the snap
   bypass, reaches a machine from Enter as it does from the pointer.
3. **A machine returns effects and never runs one.** The effects are `dispatch`, `transact`,
   `begin`, `replace`, `commit`, `discard`, `revert-own-entry`, `select`, `announce`, `refuse`,
   `arm`, and `hand-over`. A runner without React applies them to the session through one port.
4. **A status tells the editor how to treat the tool.** `at-rest`, `in-progress`, or `holding`.
   The router reads it to place the tool's keys on the ladder and to decide what Escape does.
5. **One host runs the active tool.** `ToolHost` is keyed by tool id, so the machine of an
   unarmed tool does not exist. On disarm the host sends `cancel` and discards any transaction
   left open.
6. **A transaction lasts one held gesture or one compound action.** It does not stay open while
   a tool waits at rest, because autosave and export do not see an open transaction.
7. **The contract uses the transactions of the command layer, and a machine names no session
   method.** ADR-0282 defines them, after ADR-0177. `begin` opens a transaction, and each
   `replace` gives the whole change since the gesture began, which the session applies to the
   committed document. A machine never sends the step since the last input. `transact` applies a
   group of commands as one history entry or as none. The adapter behind the port is the one file
   of the contract that calls the session's transaction methods. When another write ends a
   machine's transaction, the runner cancels the machine with the cause `interrupted`.
8. **Handle edits are small machines that the select tool hands over to.** Each element kind's
   editor entry carries the machines for its handles, so a new kind edits no shared tool.
9. **A tool's own keys are named actions.** Each has a label, registers with the router while
   the tool is armed, and appears in the palette for the same time. That keeps ADR-0050's rule.
10. **A wall run opens no transaction, and each wall is its own undo entry.** A wall is committed
    when its end corner is placed, as [[ADR-0060-immediate-commit-wall-drawing]] decided. Escape
    ends the run and keeps its walls. Backspace during a run undoes the newest entry only while
    that entry is the run's own. Nothing joins the entries of a run into one.
11. **A handle edit starts from the keyboard at a focusable handle proxy.** The handles of the
    selected element are focusable, like the plan's entity proxies. Enter picks a handle up, the
    arrows move it, Enter sets it down, and Escape puts it back. The grab runs on the host's
    keyboard rules, so a handle has no keyboard code of its own.

Decision 11 is the model that #1528 builds, and the handles of a selected porch work differently
until then ([[ADR-0289-a-selected-element-shows-the-handles-its-element-editor-defines]]). Each
porch handle is a button and a tab stop. An arrow key moves it 100 mm at once, and each press is
one undo step. Under decision 11, the handles of an element are one tab stop, the arrows move the
focus among them, and a handle is picked up and set down with Enter. #1528 turns the porch's
buttons into those proxies and removes the one-press move. The handles of a wall endpoint and an
opening jamb have no keys before that.

### The gesture primitive

12. **One recognizer turns pointer events into the tool inputs.** It applies one button guard,
    one capture rule, one cancel rule, and one drag threshold in canvas CSS pixels (4 for a
    mouse, 10 for touch and pen). The marquee's threshold of 50 plan millimeters is replaced by
    the pixel rule.
    If a press leaves the canvas before it crosses the threshold, the canvas captures the pointer
    at the leave, so the release still arrives when it ends outside the canvas.
    Only one drag runs at a time. A move with no button down, and a new press by the pointer that
    is still held, both mean a release was lost. Each cancels the old press with no command before
    anything else is routed.

### The keyboard router

13. **One listener receives every key.** The pure router lives in `session/keyboard/`, and the
    React attachment with the only window listeners lives in `bridge/react/`. The walk camera in
    `bridge/` has keys and cannot import `editor/`, so the router sits beneath both.
14. **Bindings sit on the eight rungs of ADR-0155, inside a stack of layers.** The base layer is
    the editor. A menu pushes a pass-through layer. A modal surface pushes a blocking layer, and
    nothing beneath it is asked.
15. **A key has one owner, chosen once.** The owner is resolved in the capture phase against the
    stack as it is at that instant, and it runs in the bubble phase. Nothing falls through after
    a binding ran.
16. **Every binding is labeled data.** A command, a tool action, a host key, and a held control
    each have an id and a label, so a test can list every key the editor answers.
17. **Two bindings on one rung with the same keystroke are an error at registration.** A higher
    rung may shadow a lower one, and a test pins the list of shadowed pairs.
18. **No binding claims Tab** until issue #497 is answered.
19. **The first router steps change no key.** Each listener that moves keeps what it does and
    how far it reaches. A focused button owns the arrows against every binding except the keys
    that move a tool's candidate point. Those keys work from a plain button today, and on an empty
    floor a user without a pointer has no other sound place to press them.
20. **Tools get their letter keys with the tool rack.** The commands that arm the tools exist and
    have no key. Issue #1687 adds the letters that ADR-0155 reserves, together
    with the rack (#500) that shows them, and settles `F` and `R`, which fit to content and
    rotate use today. A tool letter registers on the `pane` rung, so a key of the armed tool or of
    the selection outranks it. `R` and `Shift+R` keep turning a chimney stack that is being placed
    or is selected (ADR-0288).
21. **The candidate keys narrow to the plan in one separate change.** Issue #1679 makes the plan a
    focus stop. From then on the candidate moves only while the plan itself has the focus, and the
    exception of decision 19 ends in the same change. The owner's decision on #910 lands with it:
    with a drawing tool active, an arrow key on a focused plan entity moves neither the focus nor
    the candidate. Until then it moves both.

### What changes in earlier records

- ADR-0272: `ToolEntry` gains `machine`. An entry carries a machine or `usePointerHandlers`,
  never both. The hook slot is removed when Roof, Chimney, and Porch have moved.
- ADR-0273: `ToolFeedbackContext` becomes the output of the host. A tool stops calling
  `useArmedToolKeydown`, as that record said it would once this router landed. A change of
  selection still ends a tool's sentence, and the host applies that rule for every tool.
- ADR-0155: the ladder and the Escape order are unchanged. The layer stack is new. Single
  resolution replaces `claimKeystroke`, `wasKeystrokeClaimed`, and the `setTimeout(0)` return to
  Select.
- ADR-0106: the focus trap keeps the Tab wrap and the focus restore. Holding keys back from
  the editor becomes the job of the blocking layer.
- ADR-0060: unchanged. A wall still commits when it is placed.

No earlier specification is edited.

## Owner rulings

The owner ruled on four choices on 18 December 2026. Section 12 of the specification has each in
full.

1. Each wall of a run is its own undo entry (decision 10). The owner did not take one
   transaction for the run, whether Escape discards the run, as #1523 had it, or keeps its walls.
   Nor did the owner take committing each wall and then joining the run into one undo entry when
   it ends.
2. The pure part of the router is in `session/` and the attachment is in `bridge/`
   (decision 13). The other placements were all of it in `bridge/`, and `editor/` with a port for
   the walk camera.
3. A handle edit starts from the keyboard at a focusable handle proxy (decision 11). The other
   choices were a palette command for each handle, and no keyboard start at all.
4. The tool letter keys arrive with the tool rack (decision 20). The other choice was to add
   them with the command registry (#1522) and move fit and rotate to other keys in the same
   change.

## Rejected

- Keeping the hooks and adding a shared helper. A helper would remove some repetition. It would
  leave each tool with two input paths, and it would leave every hook mounted.
- Separate keyboard inputs in the machine (a `key` input with the raw key). Each machine would
  then write its own keyboard twin, and ADR-0243 removed exactly that duplication from the wall
  tool.
- A machine that calls the session. Tests would need a session, and the transaction
  interface would leak into every tool.
- One step for each pointer move inside the transaction. The handlers would run through every
  position on the way, and the history entry would hold a command for each move. A machine
  never sees the outcome of an effect, so it could not tell that the session had refused a step.
  A replacement with the whole change gives the document that one command on release gives
  today.
- One select machine with every handle as a state. It would name every element kind.
- The router in `editor/`. The walk keys would stay outside it, or reach it through a port
  that exists only for them.
- Resolving and running in the capture phase. A component that handles a key and stops it would
  no longer keep that key.
- Keeping the claim set. It makes the order of listeners part of the behavior, and the deferred
  return to Select came from that.

## Consequences

- A tool is testable as a table of transitions, with no DOM and no session.
- Every tool gets a keyboard path and palette entries from the host.
- The plan view stops mounting the hooks of unarmed tools.
- Key behavior becomes data that a cheat sheet, a conflict display, and a rebinding setting can
  read. A single-letter key can then be turned off or remapped, as WCAG 2.1.4 asks, once the
  setting exists.
- The migration is long: ten issues, and then the measure tool as the proof. During it, three
  kinds of tool coexist, and the plan gives the order in which each kind ends.
- Two lint rules hold the result: no key listener on the window outside the router, and no
  comparison against a tool id literal outside a tool entry.
- The marquee starts after 4 pixels of movement at every zoom. Its feel changes when the plan
  is zoomed far in or far out.
- The contract asks the command layer for one thing beyond ADR-0282: the identity of history
  entries, so that Backspace in a wall run undoes only an entry the run made. It has a stand-in
  today.
- A machine cannot assume that its transaction is still open. The runner checks before each
  step, and a machine answers `cancel` with the cause `interrupted` by returning to rest.
- A wall run keeps the history it has today: one undo entry for each wall, saved as it is drawn.
  A room of six walls takes six undo steps. Issue #1523 does not wait for the session's
  transactions (#1456) for the run.
- The handles of the selected element become one more focus stop in the plan, and each handle
  needs a label.
- `F` and `R` keep what they do, and the tools have no letter keys until the rack lands.
- Until #1679 lands, drawing from the keyboard on an empty floor means moving the candidate from a
  button that has nothing to do with the tool. It works, and few people will find it.

## References

- Specification: `docs/specs/2026-12-18-tool-contract-and-keyboard-router.md`.
- Plan: `docs/plans/2026-12-18-tool-contract-and-keyboard-router.md`.
- Round specification: `docs/specs/2026-11-14-architecture-refactor-round.md`, section 5.7.
- Keyboard model: `docs/specs/2026-07-06-keyboard-and-command-model.md`, section 2.
- Issues #1512, #691, #589, #1520 to #1528, #430, #497, #500, #910, #1121, #1456,
  #1679.
