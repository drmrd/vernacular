import {
  clipboardElements,
  clipboardSourceOf,
  freePasteOffset,
  instantiateClipboard,
  pasteEntities,
  preparePaste,
  removeElements,
  takeForClipboard,
  translatableElements,
  translateElements,
  withoutMissingElements,
  type ClipboardTake,
  type ElementKindRegistry,
  type Floor,
  type Point,
  type PreparedPaste,
} from '../../core'
import {
  hasMarkedText,
  readSystemClipboard,
  writeSystemClipboard,
  type ClipboardStore,
  type EditorSession,
  type SelectionStore,
} from '../../bridge'
import { ownsKeystroke } from './keyboard-guard'
import { rejectionMessage } from './rejection-message'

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

const NOTHING_TO_PASTE_NOTICE = 'There is nothing to paste. Copy walls or dimensions first.'

const SEVERAL_STORIES_NOTICE = 'Copy and cut take the walls and dimensions of one story at a time.'
const NOTHING_TO_COPY_NOTICE =
  'Only walls and dimensions can be copied, with the openings and bays of the walls.'

export interface SelectionKeyContext {
  session: EditorSession
  selection: SelectionStore
  clipboard: ClipboardStore
  kinds: ElementKindRegistry
  /** The floor a paste goes to; null before any floor is selected. */
  activeFloorId: string | null
  /** Shows why a paste or a nudge was refused, or what a copy, a cut, or a paste left out. */
  showRefusal?: (message: string) => void
}

// The floor a paste goes to: the active floor, falling back to the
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

function copyLeftOutNotice(count: number): string {
  return `${count} selected ${count === 1 ? 'element' : 'elements'} cannot be copied.`
}

function cutLeftOutNotice(count: number): string {
  return count === 1
    ? '1 selected element cannot be cut and stays in place.'
    : `${count} selected elements cannot be cut and stay in place.`
}

// Writes what the selection gives to both clipboards and returns it. A selection that gives
// nothing leaves the clipboards as they were, and a notice says why. An undo leaves the elements it
// removes in the selection, where the user no longer sees them, so they do not count here.
function takeSelection(
  ctx: SelectionKeyContext,
): Extract<ClipboardTake, { status: 'taken' }> | undefined {
  const project = ctx.session.getProject()
  const elements = withoutMissingElements(project, ctx.kinds, ctx.selection.getSelectedElements())
  if (elements.length === 0) return undefined
  const take = takeForClipboard(project, ctx.kinds, elements)
  if (take.status !== 'taken') {
    ctx.showRefusal?.(
      take.status === 'several-stories' ? SEVERAL_STORIES_NOTICE : NOTHING_TO_COPY_NOTICE,
    )
    return undefined
  }
  const snapshot = { ...take.snapshot, source: clipboardSourceOf(ctx.session.getProject()) }
  ctx.clipboard.write(snapshot)
  void writeSystemClipboard(snapshot)
  return take
}

function copySelection(ctx: SelectionKeyContext): void {
  const leftOutCount = takeSelection(ctx)?.leftOut.length ?? 0
  if (leftOutCount > 0) ctx.showRefusal?.(copyLeftOutNotice(leftOutCount))
}

// Cut removes exactly what the clipboard copied, so an opening without its wall stays. The notice
// comes last, because each change of the project or the selection ends a notice that stands.
function cutSelection(ctx: SelectionKeyContext): void {
  const take = takeSelection(ctx)
  if (take === undefined) {
    return
  }
  const { snapshot, leftOut } = take
  ctx.session.dispatch(removeElements(clipboardElements(snapshot)))
  ctx.selection.setSelection(leftOut)
  if (leftOut.length > 0) ctx.showRefusal?.(cutLeftOutNotice(leftOut.length))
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
    ctx.showRefusal?.(NOTHING_TO_PASTE_NOTICE)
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
  ctx.selection.setSelection(clipboardElements(entities))
  if (prepared.droppedFields > 0) {
    ctx.showRefusal?.(FIELDS_LEFT_OUT_MESSAGE)
  }
}

// Marked text is the browser's to copy (ADR-0328). An entry of the plan list or of the 3D list that
// has the focus stands for an element, so there the key stays with the plan.
function browserCopiesMarkedText(target: EventTarget | null): boolean {
  const isListEntry = target instanceof Element && target.matches('[role="option"]')
  return !isListEntry && hasMarkedText()
}

function handleClipboardKey(event: KeyboardEvent, ctx: SelectionKeyContext, floor: Floor): void {
  const key = event.key.toLowerCase()
  if (key === 'c') {
    if (browserCopiesMarkedText(event.target)) return
    event.preventDefault()
    copySelection(ctx)
  } else if (key === 'x' && ctx.selection.getSelectedElements().length > 0) {
    event.preventDefault()
    cutSelection(ctx)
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
  if (ownsKeystroke(event)) {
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
  handleClipboardKey(event, ctx, floor)
}
