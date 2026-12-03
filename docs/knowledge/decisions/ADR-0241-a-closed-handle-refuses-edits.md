---
slug: decisions/ADR-0241-a-closed-handle-refuses-edits
title: 'ADR-0241: A closed handle refuses edits and says so'
type: decision
tags: [session, document-handle, undo, notices]
related:
  [
    decisions/ADR-0175-session-layer-for-application-state,
    decisions/ADR-0176-commands-as-data-and-session-undo-history,
    decisions/ADR-0212-one-owner-holds-the-open-project,
    decisions/ADR-0240-the-recovered-copy-is-set-aside-until-the-recovery-prompt-is-answered,
  ]
sourceFiles:
  [
    session/handle/refuse-edits-after-close.ts,
    session/handle/handle-save-path.ts,
    session/handle/document-handle.ts,
    session/handle/handle-types.ts,
    app/use-handle-notices.ts,
  ]
status: current
updated: 2026-12-02
---

# ADR-0241: A closed handle refuses edits and says so

## Status

Current. Landed with the branch `fix/refuse-edits-after-project-close`.

## Context

A handle closes after its final flush: it stops autosave and frees the lock. The editor session
of the handle lives on after that, and any code that still holds it can dispatch to it. Such an
edit changed the project in memory, but nothing stored it, and the user saw no sign that the
work was lost.

## Decision

- When the handle is built, it replaces `dispatch` on its own session instance with a guard.
  Every holder of the session therefore goes through the guard, whichever reference it kept.
- The guard asks whether the handle is closed. The handle counts as closed once the final flush
  of the close has succeeded, not when the close starts. An edit that arrives while that flush
  runs is still applied and stored. A close whose flush fails leaves the handle open, and edits go
  on as before.
- A refused edit leaves the project unchanged and raises the handle notice
  `edit-refused-after-close`. The application shows it as a warning toast: "This project is
  closed, so the edit was not applied." The notice is raised once per handle, however many edits,
  undos, and redos are refused.
- A hand-over, as in a snapshot restore, marks the old handle closed as well. A stray edit to the
  old session after a restore is refused with the same notice, and it cannot change a project
  that the restored handle has replaced.
- Dispatch, `undo()`, and `redo()` are all refused once the handle is closed. `undo()` and
  `redo()` return false, change nothing, and raise the same notice.

## Consequences

- An edit after the close can no longer look applied while nothing saves it.
- Guarding at the closed state, rather than at the start of the close, means no edit the user
  makes before the final flush ends is lost.
- An undo or a redo on a closed handle cannot change the project in memory either, so the undo
  history cannot drift from what is stored.
- The design spec for the session layer, section on the document handle, points 3, 9, and 10,
  describes the refusal and the notice text.
