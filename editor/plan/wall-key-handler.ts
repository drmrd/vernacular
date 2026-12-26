import { handleNudge, resolveFloorId, type AuthoringRun } from './authoring-tool-handlers'
import { claimKeystroke } from './keyboard-guard'
import type { WallRun } from './use-wall-run'

// One keystroke while the wall tool is active: the shared run plus the event and
// the one wall run the pointer also draws on.
export type WallKeyContext = AuthoringRun & { event: KeyboardEvent; wallRun: WallRun }

type WallKeyAction = (ctx: WallKeyContext) => void

export const NEWER_CHANGE_REASON = 'Another change is newer than this wall. Use Undo to go back.'

// Place a corner at the candidate. A corner on the draw-from corner, or one that
// closes the loop, ends the run, so announce the finish; any other corner keeps
// drawing.
function placeCornerAtCandidate(ctx: WallKeyContext): void {
  if (resolveFloorId(ctx) === undefined) {
    return
  }
  ctx.event.preventDefault()
  const outcome = ctx.wallRun.placeCorner(ctx.candidate)
  ctx.reportWallDraw?.(outcome.note)
  ctx.setAnnouncement(outcome.note ?? (outcome.ended ? 'Wall run finished' : 'Wall vertex dropped'))
}

function stepBackWallRun(ctx: WallKeyContext): void {
  ctx.event.preventDefault()
  const steppedBack = ctx.wallRun.stepBack()
  ctx.reportWallDraw?.(steppedBack ? undefined : NEWER_CHANGE_REASON)
}

// Abandon an open run, claiming the key so the Escape ladder stops here and leaves
// the wall tool armed. At rest the key is left alone, so the ladder moves on.
function cancelWallRun(ctx: WallKeyContext): void {
  if (ctx.wallRun.cancel()) {
    ctx.event.preventDefault()
    claimKeystroke(ctx.event)
    ctx.reportWallDraw?.(undefined)
    ctx.setAnnouncement('Wall run cancelled')
  }
}

const WALL_KEY_ACTIONS: ReadonlyMap<string, WallKeyAction> = new Map([
  ['Enter', placeCornerAtCandidate],
  ['Backspace', stepBackWallRun],
  ['Escape', cancelWallRun],
])

// Handle one keystroke while the wall tool is active: arrow keys move the
// candidate, Enter places a corner, Backspace steps the run back, and Escape
// cancels an open run. Any other key falls through.
export function handleWallKey(ctx: WallKeyContext): void {
  if (handleNudge(ctx, ctx.event)) {
    return
  }
  WALL_KEY_ACTIONS.get(ctx.event.key)?.(ctx)
}
