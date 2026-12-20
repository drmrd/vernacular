---
slug: decisions/ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool
title: 'ADR-0272: A tool is one entry in a tool registry, and its readers name no tool'
type: decision
tags: [tools, registry, editor, tools-panel, pointer-handlers, architecture-test, public-beta]
related:
  [
    decisions/ADR-0264-an-element-kind-has-an-editor-entry-and-the-inspector-looks-it-up,
    decisions/ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference,
    decisions/ADR-0227-an-unavailable-toolbar-control-stays-focusable-and-gives-its-reason,
    decisions/ADR-0167-tool-rack-slot-and-consumer-legibility,
    decisions/ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys,
  ]
sourceFiles:
  [
    docs/plans/2026-12-17-tool-registry.md,
    docs/specs/2026-12-07-element-descriptors-and-scene-view.md,
    editor/tools/tool-entry.ts,
    editor/tools/tool-types.ts,
    editor/tools/builtin-tools.ts,
    editor/tools/tool-registry-context.ts,
    editor/tools/tool-label.ts,
    editor/tools/tools-panel.tsx,
    editor/shell/tool-rail.tsx,
    editor/plan/plan-cursor.ts,
    editor/plan/plan-view.tsx,
    editor/plan/active-tool-pointer-host.tsx,
    editor/plan/compose-pointer-handlers.ts,
    editor/elements/element-editor.ts,
    tests/architecture/tool-readers-know-no-tool-id.test.ts,
  ]
status: current
updated: 2026-12-19
---

# ADR-0272: A tool is one entry in a tool registry, and its readers name no tool

## Status

Current. It fills in the `tool?` field that [[ADR-0264-an-element-kind-has-an-editor-entry-and-the-inspector-looks-it-up]] left undeclared, and it replaces the stopgap tool entry that [[ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference]] allowed ahead of a tool contract. Both carry a dated note that points here.

## Context

Adding a tool meant editing the tool id union, the label switch, the cursor sets, the sections of the tools panel, the tool rail, and the pointer chain. The element descriptor spec left `ElementEditor.tool` unshaped until this change.

## Decision

A tool is one `ToolEntry` in a `ToolRegistry` (`editor/tools/tool-entry.ts`). A tool that draws or places an element kind hangs off that kind's editor as `ElementEditor.tool`. Select and Calibrate belong to no kind, so they are direct entries. `BUILTIN_TOOLS` (`editor/tools/builtin-tools.ts`) lists Select, the tools of the kind editors, and Calibrate, and a React context hands the registry to the editor with that list as its default. The registry refuses a second entry with the same id.

An entry carries:

- `id` and `label`, and an optional `icon`;
- `cursor`, one of `crosshair`, `grab`, or `default`;
- an optional `chip`, which places the tool in the tools panel by section and order and may supply a custom chip component (Door and Window, and Stairs, do);
- an optional `Options` component, which the tool rail shows while the tool is active;
- an optional `usePointerHandlers` hook.

The tools panel, the status-bar label, the plan cursor, and the tool rail read the registry and name no tool id. The architecture test `tests/architecture/tool-readers-know-no-tool-id.test.ts` pins that: none of the four reader files may contain a built-in tool id as a quoted literal. An id with no entry falls back safely: the label is the id, the cursor is `default`, and the panel gives Select the tab stop. `ToolId` is a plain string.

### The pointer chain

A tool's `usePointerHandlers` runs in `ActiveToolPointerHost`, which `plan-view.tsx` keys by the active tool id. A tool switch remounts the host, so the hook order never changes within a mount. After a switch, the old tool's handlers do not receive a release that lands after the switch. The host puts the handlers into a ref, and `composePointerHandlers` reads the ref at event time through `activeTool()`.

The active tool runs last in the chain, after the pan, the grabs, the built-in tools, and the selection, and an earlier member that claims the event skips it. Pointer up, cancel, and leave can still reach a tool that never saw the press (after a pan, for example), so a registered tool checks its own press state, as the built-in tools do.

The seven built-in tools have no `usePointerHandlers`. They keep their place in the fixed chain until #1528 moves them.

## Rejected

- Moving the built-in tools to registry hooks now. It rewrites the chain twice, because their hooks also feed the redraw.
- A panel-owned ordered id list. A new tool would edit it.
- A branded `ToolId`. It costs casts at every boundary. A plain string `ToolId` gives up the typo checking that the closed union had for comparisons against built-in ids. A follow-up issue (#1624) tracks a `BuiltinToolId` union for those comparisons.

## Consequences

- A new tool registers one entry, from its kind's editor or a direct list, and touches no shared file.
- Two chips with the same `order` in one section keep registry order, so the panel stays deterministic.
- The unavailable Stairs chip keeps its reason text and its focus (ADR-0227).
- Tool hooks still compare ids until #1528 and the keyboard router of #1512 replace those comparisons.
- A placement preview for a registered tool is a later, additive field on the entry or the hook result.

Note, 2026-12-17: the preview landed as a React context, not as a field. A registered tool shows its
outline, candidate, notice, and announcement through `ToolFeedbackContext`, because the Roof tool
speaks from its options in the tool rail as well as from its pointer hook
([[ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys]]).

Note, 2026-12-19: two optional fields were added for the tool that places steps on a selected porch
([[ADR-0287-the-porch-tool-draws-a-rectangle-against-the-house-and-add-steps-arms-a-second-porch-tool]]).
`ToolEntry.keepsSelection` marks a tool that works on the selected element, so arming it does not
clear the selection and Escape does not either (see the 2026-12-19 update of
[[ADR-0155-keyboard-and-command-model]]). `ElementEditor.secondaryTools` lists the tools of a kind
that a control other than a chip arms. `BUILTIN_TOOLS` puts them right after the kind's own `tool`.

## References

- Plan: `docs/plans/2026-12-17-tool-registry.md`.
- Spec: `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, section 5.7.
- [[ADR-0264-an-element-kind-has-an-editor-entry-and-the-inspector-looks-it-up]]: the editor entry that carries `tool`.
- [[ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference]]: the stopgap tool entry.
- [[ADR-0227-an-unavailable-toolbar-control-stays-focusable-and-gives-its-reason]]: the focusable unavailable chip.
- [[ADR-0167-tool-rack-slot-and-consumer-legibility]]: the tool rack slot.
