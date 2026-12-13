import {
  buildClipboardSnapshot,
  deleteEntities,
  DIMENSION_KIND_ID,
  instantiateClipboard,
  OPENING_KIND_ID,
  pasteEntities,
  translateEntities,
  WALL_KIND_ID,
  type ElementRef,
  type Floor,
  type InstantiatedEntities,
  type Point,
} from '../../core'
import {
  readSystemClipboard,
  writeSystemClipboard,
  type ClipboardStore,
  type EditorSession,
  type SelectionStore,
} from '../../bridge'
import { ownsKeystroke } from './keyboard-guard'
import { selectedEntityIds } from './selection-entities'

// A plain arrow nudge moves by a grid step; holding shift moves by a coarse step.
const NUDGE_STEP_MM = 100
const NUDGE_SHIFT_STEP_MM = 1000
// Paste lands the copy offset from the original so it is visible and distinct;
// paste-at-pointer is a documented follow-up.
const PASTE_OFFSET: Point = { x: 300, y: 300 }

export interface SelectionKeyContext {
  session: EditorSession
  selection: SelectionStore
  clipboard: ClipboardStore
  selectedIds: ReadonlySet<string>
  /** The floor the clipboard keys read and write; null before any floor is selected. */
  activeFloorId: string | null
}

// The floor the keyboard actions target: the active floor, falling back to the
// first floor when none is active yet (a single-floor project before any switch).
function activeFloor(ctx: SelectionKeyContext): Floor | undefined {
  const project = ctx.session.getProject()
  return project.floors.find((floor) => floor.id === ctx.activeFloorId) ?? project.floors[0]
}

// The arrow keys nudge in world space (y increases upward), or null for any other key.
function nudgeDelta(key: string, step: number): Point | null {
  switch (key) {
    case 'ArrowUp':
      return { x: 0, y: step }
    case 'ArrowDown':
      return { x: 0, y: -step }
    case 'ArrowLeft':
      return { x: -step, y: 0 }
    case 'ArrowRight':
      return { x: step, y: 0 }
    default:
      return null
  }
}

// The element references of the pasted entities, so the paste selects its copies.
function pastedSelection(entities: InstantiatedEntities): ElementRef[] {
  return [
    ...entities.walls.map((wall) => ({ kind: WALL_KIND_ID, id: wall.id })),
    ...entities.openings.map((opening) => ({ kind: OPENING_KIND_ID, id: opening.id })),
    ...entities.dimensions.map((dimension) => ({ kind: DIMENSION_KIND_ID, id: dimension.id })),
  ]
}

function copySelection(ctx: SelectionKeyContext, floor: Floor, ids: string[]): void {
  if (ids.length === 0) {
    return
  }
  const snapshot = buildClipboardSnapshot(floor, ids)
  ctx.clipboard.write(snapshot)
  void writeSystemClipboard(snapshot)
}

function deleteSelection(ctx: SelectionKeyContext, floorId: string, ids: string[]): void {
  ctx.session.dispatch(deleteEntities(floorId, ids))
  ctx.selection.clear()
}

// Prefers a valid operating-system payload, falling back to the in-app store, so
// paste works within a session and across tabs when clipboard access is granted.
async function pasteSelection(ctx: SelectionKeyContext, floorId: string): Promise<void> {
  const snapshot = (await readSystemClipboard()) ?? ctx.clipboard.read()
  if (snapshot === undefined) {
    return
  }
  const entities = instantiateClipboard(snapshot, PASTE_OFFSET)
  ctx.session.dispatch(pasteEntities(floorId, entities))
  ctx.selection.setSelection(pastedSelection(entities))
}

// One keystroke against a resolved floor and selection.
interface KeyAction {
  event: KeyboardEvent
  ctx: SelectionKeyContext
  floor: Floor
  ids: string[]
}

function handleClipboardKey({ event, ctx, floor, ids }: KeyAction): void {
  const key = event.key.toLowerCase()
  if (key === 'c') {
    event.preventDefault()
    copySelection(ctx, floor, ids)
  } else if (key === 'x' && ids.length > 0) {
    event.preventDefault()
    copySelection(ctx, floor, ids)
    deleteSelection(ctx, floor.id, ids)
  } else if (key === 'v') {
    event.preventDefault()
    void pasteSelection(ctx, floor.id)
  }
}

// Delete and Backspace belong to the delete-selection command, which owns them
// for the whole editor. A second claim here would dispatch the same removal a
// second time and cost the user an extra undo, so the arrow keys here only nudge.
function handleNudgeKey({ event, ctx, floor, ids }: KeyAction): void {
  const delta = nudgeDelta(event.key, event.shiftKey ? NUDGE_SHIFT_STEP_MM : NUDGE_STEP_MM)
  if (delta !== null) {
    event.preventDefault()
    ctx.session.dispatch(translateEntities(floor.id, ids, delta))
  }
}

/** One keydown under the select tool: an arrow key nudges; copy, cut, and paste use the clipboard. */
export function handleSelectionKey(event: KeyboardEvent, ctx: SelectionKeyContext): void {
  if (ownsKeystroke(event.target, event.key)) {
    return
  }
  const floor = activeFloor(ctx)
  if (floor === undefined) {
    return
  }
  const action: KeyAction = { event, ctx, floor, ids: selectedEntityIds(ctx.selectedIds) }
  if (event.metaKey || event.ctrlKey) {
    handleClipboardKey(action)
    return
  }
  if (action.ids.length > 0) {
    handleNudgeKey(action)
  }
}
