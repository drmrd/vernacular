import {
  acceptedPorch,
  outlineCornerFacing,
  outlineEdgeFacing,
  porchHandleChangeRefusal,
  porchHandles,
  porchResized,
  setPorchOutlineAndSteps,
  stepsFittedTo,
  withResizedEdgesMarked,
  woundStoredPorch,
  type Command,
  type ElementRef,
  type Floor,
  type Point,
  type Porch,
  type PorchEdge,
  type PorchHandle,
  type Project,
} from '../../../core'
import type { ElementHandles, HandleGesture } from '../element-handles'
import { namedBySide } from '../compass-side-names'
import { porchRefusalSentence, porchSizeSentence } from './porch-tool-messages'

interface HostedPorch {
  readonly floor: Floor
  readonly porch: Porch
}

/**
 * The porch and its floor. The porch is wound as a resize stores it, so a porch that a file stores
 * clockwise has the same handles, in the same order, before and after the first resize.
 */
function hostedPorch(project: Project, ref: ElementRef): HostedPorch | undefined {
  const hosted = project.floors
    .flatMap((floor) => (floor.porches ?? []).map((porch) => ({ floor, porch })))
    .find(({ porch }) => porch.id === ref.id)
  return hosted && { floor: hosted.floor, porch: woundStoredPorch(hosted.porch) }
}

// A porch has one corner handle and one edge handle for each edge.
function handleId({ kind, edgeId }: PorchHandle): string {
  return `${kind}:${edgeId}`
}

/** "Northeast corner" or "South edge": the compass side of the porch that the handle is on. */
function handleLabel(porch: Porch, handle: PorchHandle, northBearing = 0): string {
  const facing = handle.kind === 'corner' ? outlineCornerFacing : outlineEdgeFacing
  const side = facing(porch.outline, handle.edgeId, northBearing)
  return side === undefined ? '' : namedBySide(side, handle.kind)
}

interface HandleChange extends HostedPorch {
  readonly resized: PorchEdge[]
}

/** The porch at the gesture's start and the outline that the handle at the point gives it. */
function handleChange(
  { project, ref, handleId: id }: HandleGesture,
  point: Point,
): HandleChange | undefined {
  const hosted = hostedPorch(project, ref)
  if (hosted === undefined) return undefined
  const handle = porchHandles(hosted.porch).find((candidate) => handleId(candidate) === id)
  const resized = handle && porchResized(hosted.porch, handle, point)
  return resized && { ...hosted, resized }
}

/** Why the house does not allow the change, if it does not. */
function houseRefusal(project: Project, { floor, porch, resized }: HandleChange) {
  return porchHandleChangeRefusal(project, floor.id, porch, { ...porch, outline: resized })
}

/**
 * The command for a resized outline, its edges marked again and the steps fitted to it. A porch the
 * rules refuse gives none, so a drag stops at the last outline that held.
 */
function resizeCommand({ floor, porch, resized }: HandleChange): Command | undefined {
  const outline = withResizedEdgesMarked(porch, resized, floor.walls)
  const steps = stepsFittedTo(porch, outline)
  return (
    acceptedPorch({ ...porch, outline, steps }) &&
    setPorchOutlineAndSteps(floor.id, porch.id, { outline, steps })
  )
}

/** The corner and edge handles of a right-angled porch, which keep its corners square. */
export const porchHandleEditing: ElementHandles = {
  handlesOf: (project, ref) => {
    const porch = hostedPorch(project, ref)?.porch
    if (porch === undefined) return []
    return porchHandles(porch).map((handle) => ({
      id: handleId(handle),
      point: handle.point,
      label: handleLabel(porch, handle, project.site?.northBearing),
    }))
  },
  moveHandle: (gesture, point) => {
    const change = handleChange(gesture, point)
    return change && !houseRefusal(gesture.project, change) ? resizeCommand(change) : undefined
  },
  refusalSentence: (gesture, point) => {
    const change = handleChange(gesture, point)
    const refusal = change && houseRefusal(gesture.project, change)
    return refusal && porchRefusalSentence(refusal)
  },
  sizeSentence: (project, ref) => {
    const porch = hostedPorch(project, ref)?.porch
    return porch && porchSizeSentence(porch, project.meta.units)
  },
}
