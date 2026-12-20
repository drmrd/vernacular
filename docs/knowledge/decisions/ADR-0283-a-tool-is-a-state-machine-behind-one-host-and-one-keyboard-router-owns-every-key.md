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
  ]
sourceFiles:
  [
    docs/specs/2026-12-18-tool-contract-and-keyboard-router.md,
    docs/plans/2026-12-18-tool-contract-and-keyboard-router.md,
    editor/tools/tool-entry.ts,
    editor/plan/wall-tool.ts,
    editor/plan/keyboard-guard.ts,
    editor/commands/use-keybindings.ts,
  ]
status: proposed
updated: 2026-12-18
---

# ADR-0283: A tool is a state machine behind one host, and one keyboard router owns every key

## Status

Proposed on 18 December 2026 with the specification
`docs/specs/2026-12-18-tool-contract-and-keyboard-router.md` and its plan, for issue #1512 under
the tool epic #691. It becomes accepted when the owner has ruled on the four decisions of section
12 of the specification. One of them, the wall run, decides whether
[[ADR-0060-immediate-commit-wall-drawing]] stands or is superseded in part, and this record is
updated with that ruling before the wall machine is built.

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
chain, each gated on the tool id. Two registered tools bring a pointer hook and a key hook of
their own. Six handle edits sit in the chain ahead of all of them. The plan view mounts all of
these whichever tool is armed, and about forty comparisons against a tool id literal remain.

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
   writes no keyboard path of its own.
3. **A machine returns effects and never runs one.** The effects are `dispatch`, `begin`,
   `commit`, `discard`, `revert-own-entry`, `merge-own-entries`, `select`, `announce`, `refuse`,
   `arm`, and `hand-over`. A runner without React applies them to the session through one port.
4. **A status tells the editor how to treat the tool.** `at-rest`, `in-progress`, or `holding`.
   The router reads it to place the tool's keys on the ladder and to decide what Escape does.
5. **One host runs the active tool.** `ToolHost` is keyed by tool id, so the machine of an
   unarmed tool does not exist. On disarm the host sends `cancel` and discards any transaction
   left open.
6. **A transaction lasts one held gesture or one compound action.** It does not stay open while
   a tool waits at rest, because autosave and export do not see an open transaction.
7. **The contract assumes the transactions of ADR-0177 and names no session method.** The
   command layer is specified in parallel. The port is the one file that changes when its names
   settle.
8. **Handle edits are small machines that the select tool hands over to.** Each element kind's
   editor entry carries the machines for its handles, so a new kind edits no shared tool.
9. **A tool's own keys are named actions.** Each has a label, registers with the router while
   the tool is armed, and appears in the palette for the same time. That keeps ADR-0050's rule.

### The gesture primitive

10. **One recognizer turns pointer events into the tool inputs.** It applies one button guard,
    one capture rule, one cancel rule, and one drag threshold in canvas CSS pixels (4 for a
    mouse, 10 for touch and pen). The marquee's threshold of 50 plan millimeters is replaced by
    the pixel rule.

### The keyboard router

11. **One listener receives every key.** The pure router lives in `session/keyboard/`, and the
    React attachment with the only window listeners lives in `bridge/react/`. The walk camera in
    `bridge/` has keys and cannot import `editor/`, so the router sits beneath both.
12. **Bindings sit on the eight rungs of ADR-0155, inside a stack of layers.** The base layer is
    the editor. A menu pushes a pass-through layer. A modal surface pushes a blocking layer, and
    nothing beneath it is asked.
13. **A key has one owner, chosen once.** The owner is resolved in the capture phase against the
    stack as it is at that instant, and it runs in the bubble phase. Nothing falls through after
    a binding ran.
14. **Every binding is labeled data.** A command, a tool action, a host key, and a held control
    each have an id and a label, so a test can list every key the editor answers.
15. **Two bindings on one rung with the same keystroke are an error at registration.** A higher
    rung may shadow a lower one, and a test pins the list of shadowed pairs.
16. **No binding claims Tab** until issue #497 is answered.
17. **The first router steps change no key.** Each listener that moves keeps what it does and
    how far it reaches.

### What changes in earlier records

- ADR-0272: `ToolEntry` gains `machine`. An entry carries a machine or `usePointerHandlers`,
  never both. The hook slot is removed when Roof, Chimney, and Porch have moved.
- ADR-0273: `ToolFeedbackContext` becomes the output of the host. A tool stops calling
  `useArmedToolKeydown`, as that record said it would once this router landed.
- ADR-0155: the ladder and the Escape order are unchanged. The layer stack is new. Single
  resolution replaces `claimKeystroke`, `wasKeystrokeClaimed`, and the `setTimeout(0)` return to
  Select.
- ADR-0106: the focus trap keeps the Tab wrap and the focus restore. Holding keys back from
  the editor becomes the job of the blocking layer.

No earlier specification is edited.

## Open decisions

The owner rules on these. The contract supports each option, so the gesture primitive and the
router can be built before the rulings.

1. The wall run in the history. Recommended: each wall commits when it is placed, as
   ADR-0060 has it, and the run merges into one undo step when it ends, once the session can
   merge. The wording of #1523 ("a wall run is one transaction: Escape discards it") is the
   alternative, and it would supersede ADR-0060 in part.
2. The layer of the router. Recommended as decided above. The alternatives are all of it in
   `bridge/`, or in `editor/` with a port for the walk camera.
3. The keyboard start of a handle edit. Recommended: focusable handle proxies beside the
   plan's entity proxies.
4. When tools get letter keys. Recommended: with the tool rack (#500), because two reserved
   letters are in use for fit and rotate today.

## Rejected

- Keeping the hooks and adding a shared helper. A helper would remove some repetition. It would
  leave each tool with two input paths, and it would leave every hook mounted.
- Separate keyboard inputs in the machine (a `key` input with the raw key). Each machine would
  then write its own keyboard twin, and ADR-0243 removed exactly that duplication from the wall
  tool.
- A machine that calls the session. Tests would need a session, and the transaction
  interface would leak into every tool.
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
- The contract asks the command layer for two things beyond ADR-0177: the identity of history
  entries, and a merge of adjacent entries. The first has a stand-in today. The second is needed
  only for the recommended wall rule.

## References

- Specification: `docs/specs/2026-12-18-tool-contract-and-keyboard-router.md`.
- Plan: `docs/plans/2026-12-18-tool-contract-and-keyboard-router.md`.
- Round specification: `docs/specs/2026-11-14-architecture-refactor-round.md`, section 5.7.
- Keyboard model: `docs/specs/2026-07-06-keyboard-and-command-model.md`, section 2.
- Issues #1512, #691, #589, #1520 to #1528, #430, #497, #500, #1121, #1456.
