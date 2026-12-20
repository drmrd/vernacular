import {
  acceptedPorch,
  outlineCornerFacing,
  outlineEdgeFacing,
  porchHandles,
  porchResized,
  setPorchOutlineAndSteps,
  stepsFittedTo,
  withResizedEdgesMarked,
  woundStoredPorch,
  type Command,
  type ElementRef,
  type Floor,
  type Porch,
  type PorchEdge,
  type PorchHandle,
  type Project,
} from '../../../core'
import type { ElementHandles } from '../element-handles'
import { namedBySide } from './porch-flight-names'
import { porchSizeSentence } from './porch-tool-messages'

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

/**
 * The command for a resized outline, its edges marked again and the steps fitted to it. A porch the
 * rules refuse gives none, so a drag stops at the last outline that held.
 */
function resizeCommand(
  { floor, porch }: HostedPorch,
  resized: readonly PorchEdge[],
): Command | undefined {
  const outline = withResizedEdgesMarked(porch, resized, floor.walls)
  const steps = stepsFittedTo(porch, outline)
  return (
    acceptedPorch({ ...porch, outline, steps }) &&
    setPorchOutlineAndSteps(floor.id, porch.id, { outline, steps })
  )
}

/** The corner and edge handles of a rectangle porch, which keep it a rectangle. */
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
    const hosted = hostedPorch(gesture.project, gesture.ref)
    if (hosted === undefined) return undefined
    const handles = porchHandles(hosted.porch)
    const handle = handles.find((candidate) => handleId(candidate) === gesture.handleId)
    const resized = handle && porchResized(hosted.porch, handle, point)
    return resized && resizeCommand(hosted, resized)
  },
  sizeSentence: (project, ref) => {
    const porch = hostedPorch(project, ref)?.porch
    return porch && porchSizeSentence(porch, project.meta.units)
  },
}
