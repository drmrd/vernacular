---
slug: decisions/ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys
title: 'ADR-0273: A registered tool shows its feedback through one context and owns its keys'
type: decision
tags: [tools, registry, editor, plan-view, accessibility, live-region, keyboard, public-beta]
related:
  [
    decisions/ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool,
    decisions/ADR-0115-keyboard-plan-authoring,
    decisions/ADR-0243-one-wall-run-shared-by-keyboard-and-pointer,
    decisions/ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces,
    decisions/ADR-0275-the-chimney-tool-places-one-stack-per-press-on-the-active-floor,
  ]
sourceFiles:
  [
    docs/plans/2026-12-17-roof-tool.md,
    editor/tools/tool-feedback-context.ts,
    editor/tools/tool-feedback-provider.tsx,
    editor/shell/shell-providers.tsx,
    editor/plan/use-end-of-tool-sentence.ts,
    editor/plan/tool-feedback-layer.tsx,
    editor/plan/candidate-marker.tsx,
    editor/plan/plan-overlay.tsx,
    editor/plan/overlay-announce.ts,
    editor/plan/use-tool-speech.ts,
    editor/plan/use-escape-to-select.ts,
    editor/plan/keyboard-guard.ts,
    editor/elements/roof/use-roof-tool.ts,
    editor/plan/use-corner-tool-keys.ts,
    editor/tools/registered-tool-feedback.test.tsx,
    editor/tools/registered-tool-escape.test.tsx,
  ]
status: current
updated: 2026-12-20
---

# ADR-0273: A registered tool shows its feedback through one context and owns its keys

## Status

Current. Built with the Roof tool for issue #1551. It extends
[[ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool]], which left a
preview for a registered tool as later work, and [[ADR-0115-keyboard-plan-authoring]], which routes
the keys of the built-in tools through one switch. It supersedes neither. Both carry a dated note
that points here.

Note, 2026-12-17: the Chimney tool is the second tool to use this context and these keys. It
shows a ghost as the outline, takes no Escape, and moved `keyBelongsElsewhere` and
`candidateSentence` into `editor/plan/` ([[ADR-0275-the-chimney-tool-places-one-stack-per-press-on-the-active-floor]]).

Note, 2026-12-19: an edit under Select can now speak through this context too, so a sentence under
Select needs an end. See "The end of a sentence under Select".

## Context

ADR-0272 gave a tool one registry entry with a pointer hook, but a registered tool still had no way
to show anything on the plan. The candidate marker, the keyboard router (`routeAuthoringKey`), the
refusal text, and the Escape rung all compared built-in tool ids. ADR-0272 expected the preview to
arrive as a field on the entry or on the hook result.

The Roof tool is the first registered tool that draws, and it speaks from two places. Its pointer
hook runs inside the plan view, and its "Cover this story" button sits in the tool rail, outside
the plan view. A field on the hook result would reach only the first.

## Decision

### One feedback context

`ToolFeedbackContext` (`editor/tools/tool-feedback-context.ts`) holds what the active registered
tool shows on the plan:

- `outline`: the closed outline of the shape in progress, in plan millimeters;
- `candidate`: where the keyboard would set the next point. In a tool that draws by corners the
  pointer moves it too (ADR-0274, "How a tool that draws by corners takes a corner");
- `notice`: a refusal, shown over the plan and spoken;
- `announcement`: one sentence for the live region;
- `transient`: marks an announcement that the next pointer move clears. A change of selection ends
  every announcement, marked or not (see "The live region and the notice").

`ToolFeedbackProvider` sits in the editor shell's providers and empties the feedback when the
active tool changes. Outside a provider, as in a story or an isolated plan test, `useToolFeedback()`
gives empty feedback and functions that do nothing.

The value has three functions:

- `show(feedback)` replaces the feedback and raises `attempt`. The live region's carrier element is
  keyed by `attempt`, so every call speaks again, even with the same sentence. A tool calls `show()`
  only when it has a new sentence, never on each pointer move.
- `moveOutline(outline, candidate)` updates the outline and, when the tool gives one, the candidate.
  It keeps the notice and the announcement and does not raise `attempt`, so the shape follows the
  pointer in silence and a refusal stays on screen.
- `clear()` empties everything, outline and candidate included.

A tool that ends with a sentence, as the porch's steps tool does with "Steps added", calls
`returnToSelect(feedback)` from `useReturnToSelect()`. The provider changes the tool to Select and
shows the feedback in one update. A tool that called `setTool` and then `show` loses its
sentence, because the change of tool empties the feedback. The function has a context of its own, so
a component that only ends a tool does not render again each time the feedback changes. Outside a
provider it does nothing, and the armed tool stays armed.

The provider does not clear a `transient` announcement by itself. The tool reads the flag and calls
`show({})` on its next pointer move, so a passing sentence does not stand over the next drawing. The
Roof tool marks "Roof placed" and "Story covered with 2 roofs" this way. It never marks a notice
transient, so a refusal stays until the tool shows something new or the tool changes.

### The end of a sentence under Select

A tool sentence, notice or announcement, hides the selection and the snap in the live region. Under
an armed tool the tool ends it. Under Select no tool is there to do that, so one rule does it for all:
the sentence ends at the next change of the selection or of the project, undo and redo included, and
when the plan is hidden. A pointer move does not end it. An ended sentence empties the feedback, so it
cannot come back when the plan is mounted again.

`useEndOfToolSentence()` holds the rule, and a layer in the shell's providers mounts it once. It runs
in the shell and not in the plan because a change made while only the 3D view is open must end the
sentence too. The rule does not ask which edit said the sentence. The selection store and the session
call their listeners inside the change, so an edit that speaks makes its change first and calls
`show()` after it. Its own change ends the sentence before, and the new one stands. An edit that also
returns to Select calls `returnToSelect(feedback)` instead, because the change of tool empties the
feedback.

### What the plan draws

`ToolFeedbackLayer` (`editor/plan/tool-feedback-layer.tsx`) draws the outline as an SVG polygon
and the candidate as the same dot the built-in tools use (`CandidateDot`), placed with
`worldToScreen` in the DOM overlay. The layer is `aria-hidden` and takes no pointer events, because
the announcement carries the meaning. The canvas drawing code does not change.

### The live region and the notice

The plan keeps its one polite live region. The plan had predicted that a tool's notice and
announcement would win over the built-in texts. The code puts them after the built-in texts. The
live region reads, in order:

1. the wall-authoring announcement of the built-in tools, which also carries the wall notice;
2. a built-in placement refusal;
3. the registered tool's notice;
4. the registered tool's announcement;
5. the angle lock;
6. the snap;
7. the selection.

A tool's announcement has a second end besides the pointer move: it stops when the selection on the
plan changes after the announcement was shown. Without this, a keyboard user
never moves the pointer, so "Porch placed" would hide "Selected Wall 1, 8.00 m" until the tool
spoke again. `useToolSpeech` (`editor/plan/use-tool-speech.ts`) holds the rule once for every
registered tool:

- It applies to every announcement, marked `transient` or not. "Porch corner set" is not marked,
  so a pointer move leaves it standing, but a new selection ends it.
- A placement selects what it placed. That selection reaches the plan in the same commit as the new
  attempt, so it does not end the sentence, whichever of the two calls the tool makes first.
- It compares the selected elements that the plan shows, not the selection store. Undo takes a
  placed porch off the plan and leaves its reference in the store, and the region must then say
  "Selection cleared".
- An ended announcement stays ended, even when the earlier selection returns, until the tool calls
  `show()` again.
- Only the speech ends. The feedback itself does not change, so the outline, the candidate, and the
  first corner stay. A notice is not affected.

The visible notice strip reads the placement refusal, else the wall notice, else the tool's
notice. The carrier element is keyed by the refusal's attempt, else the tool's attempt, else the
wall notice's attempt. The order rarely decides anything: a wall or placement text belongs to a
built-in tool and a tool text to a registered one, so the two never stand at the same time, and a
change of tool clears both.

### A registered tool owns its keys

A registered tool subscribes its own window listener with `useArmedToolKeydown` and applies the
shared guards itself: `isTextEntry`, `buttonOwnsEnter`, `isActivationPressAlreadyHandled`, and
`claimKeystroke` when it acts. `routeAuthoringKey` gains no case. The hook runs inside
`ActiveToolPointerHost`, so the listener lives exactly as long as the tool is armed. When the
keyboard router of #1512 lands, the tool's keys move to it.

### Escape at rest leaves every tool but Select

`useEscapeToSelect` no longer keeps a list of placement tools. Under any tool other than Select, an
Escape that no tool claimed and no control owns returns to Select. A tool that cancels a run in
progress claims the key and stays armed, so the first Escape drops the run and the second leaves.
For the seven built-in tools this is the same set the old list held.

## Rejected

- A field on the entry or on the hook result, as ADR-0272 expected. The options component in the
  tool rail could not reach it.
- Putting the tool's texts ahead of the built-in texts. It would change the code of the built-in
  tools for a case that never occurs, because the two sets never stand together.
- A case for the Roof tool in `routeAuthoringKey`. It would add a branch on a tool id, which
  ADR-0272 forbids in the plan readers.
- A canvas-drawn preview. It would add a branch to the plan drawing code for every registered tool.

## Consequences

- A new registered tool shows a shape, a candidate, a notice, and a sentence without touching
  `editor/plan/`. The Porch tool (#1515) reuses it.
- The built-in tools still use their own candidate marker, refusal text, and router until #1528 and
  #1512 move them.
- Two registered tools never compete for the context, because only the active one is mounted.

## References

- Plan: `docs/plans/2026-12-17-roof-tool.md`, decisions 3, 4, and 5.
- [[ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool]]: the tool
  registry this extends.
- [[ADR-0115-keyboard-plan-authoring]]: the keyboard path of the built-in tools and the one live
  region.
- [[ADR-0274-the-roof-tool-covers-a-story-in-one-step-or-draws-a-rectangle-by-two-corners-that-snap-to-wall-faces]]:
  the first tool that uses the context.
