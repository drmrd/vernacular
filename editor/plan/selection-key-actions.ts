import {
  BAY_KIND_ID,
  buildClipboardSnapshot,
  clipboardSourceOf,
  DIMENSION_KIND_ID,
  freePasteOffset,
  instantiateClipboard,
  OPENING_KIND_ID,
  pasteEntities,
  preparePaste,
  removeElements,
  translatableElements,
  translateElements,
  WALL_KIND_ID,
  type ClipboardSnapshot,
  type ElementKindRegistry,
  type ElementRef,
  type Floor,
  type Point,
  type PreparedPaste,
} from '../../core'
import {
  readSystemClipboard,
  writeSystemClipboard,
  type ClipboardStore,
  type EditorSession,
  type SelectionStore,
} from '../../bridge'
import { ownsKeystroke } from './keyboard-guard'
import { rejectionMessage } from './rejection-message'
import { selectedEntityIds } from './selection-entities'

// A plain arrow nudge moves by a grid step; holding shift moves by a coarse step.
const NUDGE_STEP_MM = 100
const NUDGE_SHIFT_STEP_MM = 1000
// Paste lands the copy whole steps away from the original, on the first place that no earlier copy
// takes, so it is visible and distinct; paste-at-pointer is a documented follow-up.
const PASTE_STEP: Point = { x: 300, y: 300 }

const FIELDS_LEFT_OUT_MESSAGE =
  'Some details of the copied elements come from a newer version of Vernacular and were left out.'

const OTHER_FORMAT_MESSAGE =
  'These elements come from a version of Vernacular that uses another file format, so nothing was pasted.'
const NOT_VALID_MESSAGE = 'The copied elements do not fit the file format, so nothing was pasted.'

type PasteRefusalReason = Extract<PreparedPaste, { ok: false }>['reason']

function pasteRefusalMessage(reason: PasteRefusalReason): string {
  return reason === 'other-version' ? OTHER_FORMAT_MESSAGE : NOT_VALID_MESSAGE
}

export interface SelectionKeyContext {
  session: EditorSession
  selection: SelectionStore
  clipboard: ClipboardStore
  selectedIds: ReadonlySet<string>
  kinds: ElementKindRegistry
  /** The floor the clipboard keys read and write; null before any floor is selected. */
  activeFloorId: string | null
  /** Shows why a paste or a nudge was refused, or what a paste left out. */
  showRefusal?: (message: string) => void
}

// The floor the clipboard keys target: the active floor, falling back to the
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

/** How far an arrow key moves what it acts on, in plan millimeters, or null for any other key. */
export function arrowStep({
  key,
  shiftKey,
}: Pick<KeyboardEvent, 'key' | 'shiftKey'>): Point | null {
  return nudgeDelta(key, shiftKey ? NUDGE_SHIFT_STEP_MM : NUDGE_STEP_MM)
}

// The element references of a set of entities: the pasted copies to select, or the copied
// originals to remove.
function elementRefsOf(entities: ClipboardSnapshot): ElementRef[] {
  return [
    ...entities.walls.map((wall) => ({ kind: WALL_KIND_ID, id: wall.id })),
    ...entities.openings.map((opening) => ({ kind: OPENING_KIND_ID, id: opening.id })),
    ...entities.dimensions.map((dimension) => ({ kind: DIMENSION_KIND_ID, id: dimension.id })),
    ...(entities.bays ?? []).map((bay) => ({ kind: BAY_KIND_ID, id: bay.id })),
  ]
}

// Writes the selection's snapshot and returns the elements it holds; an empty
// snapshot is not written, so copying nothing leaves the clipboard as it was.
function copyElementsToClipboard(
  ctx: SelectionKeyContext,
  floor: Floor,
  ids: string[],
): ElementRef[] {
  const source = clipboardSourceOf(ctx.session.getProject())
  const snapshot = { ...buildClipboardSnapshot(floor, ids), source }
  const copied = elementRefsOf(snapshot)
  if (copied.length > 0) {
    ctx.clipboard.write(snapshot)
    void writeSystemClipboard(snapshot)
  }
  return copied
}

function copySelection(ctx: SelectionKeyContext, floor: Floor, ids: string[]): void {
  copyElementsToClipboard(ctx, floor, ids)
}

// Cut removes exactly what the clipboard copied, so an opening without its wall stays.
function cutSelection(ctx: SelectionKeyContext, floor: Floor, ids: string[]): void {
  const copied = copyElementsToClipboard(ctx, floor, ids)
  if (copied.length === 0) {
    return
  }
  ctx.session.dispatch(removeElements(copied))
  ctx.selection.clear()
}

// The floor as it is now: an earlier paste may have landed on it since the keystroke.
function currentFloor(ctx: SelectionKeyContext, floor: Floor): Floor {
  return ctx.session.getProject().floors.find(({ id }) => id === floor.id) ?? floor
}

// Prefers a valid operating-system payload, falling back to the in-app store, so
// paste works within a session and across tabs when clipboard access is granted.
// A refused paste adds nothing, so the selection stays on what it was.
async function pasteSelection(ctx: SelectionKeyContext, floor: Floor): Promise<void> {
  const snapshot = (await readSystemClipboard()) ?? ctx.clipboard.read()
  if (snapshot === undefined) {
    return
  }
  const prepared = preparePaste(snapshot, ctx.session.getProject())
  if (!prepared.ok) {
    ctx.showRefusal?.(pasteRefusalMessage(prepared.reason))
    return
  }
  const offset = freePasteOffset(prepared.snapshot, currentFloor(ctx, floor), PASTE_STEP)
  const entities = instantiateClipboard(prepared.snapshot, offset)
  const refusal = rejectionMessage(ctx.session.dispatch(pasteEntities(floor.id, entities)))
  if (refusal !== null) {
    ctx.showRefusal?.(refusal)
    return
  }
  ctx.selection.setSelection(elementRefsOf(entities))
  if (prepared.droppedFields > 0) {
    ctx.showRefusal?.(FIELDS_LEFT_OUT_MESSAGE)
  }
}

// One clipboard keystroke against a resolved floor and selection.
interface ClipboardKeyAction {
  event: KeyboardEvent
  ctx: SelectionKeyContext
  floor: Floor
  ids: string[]
}

function handleClipboardKey({ event, ctx, floor, ids }: ClipboardKeyAction): void {
  const key = event.key.toLowerCase()
  if (key === 'c') {
    event.preventDefault()
    copySelection(ctx, floor, ids)
  } else if (key === 'x' && ids.length > 0) {
    event.preventDefault()
    cutSelection(ctx, floor, ids)
  } else if (key === 'v') {
    event.preventDefault()
    void pasteSelection(ctx, floor)
  }
}

function handleNudgeKey(event: KeyboardEvent, ctx: SelectionKeyContext): void {
  if (event.defaultPrevented) return
  const delta = arrowStep(event)
  const movable = translatableElements(ctx.kinds, ctx.selection.getSelectedElements())
  if (delta !== null && movable.length > 0) {
    event.preventDefault()
    const refusal = rejectionMessage(ctx.session.dispatch(translateElements(movable, delta)))
    if (refusal !== null) ctx.showRefusal?.(refusal)
  }
}

/** One keydown under the select tool: an arrow key nudges; copy, cut, and paste use the clipboard. */
export function handleSelectionKey(event: KeyboardEvent, ctx: SelectionKeyContext): void {
  if (ownsKeystroke(event.target, event.key)) {
    return
  }
  if (!event.metaKey && !event.ctrlKey) {
    handleNudgeKey(event, ctx)
    return
  }
  const floor = activeFloor(ctx)
  if (floor === undefined) {
    return
  }
  handleClipboardKey({ event, ctx, floor, ids: selectedEntityIds(ctx.selectedIds) })
}
