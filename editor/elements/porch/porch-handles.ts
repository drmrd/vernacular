import {
  acceptedPorch,
  outlineEdgeFacing,
  polygonArea,
  porchHandles,
  porchResized,
  setPorchOutlineAndSteps,
  stepsFittedTo,
  withResizedEdgesMarked,
  type Command,
  type ElementRef,
  type Floor,
  type Porch,
  type PorchEdge,
  type PorchHandle,
  type Project,
} from '../../../core'
import type { ElementHandles } from '../element-handles'

const EIGHTH_TURN = Math.PI / 2 / 2

interface HostedPorch {
  readonly floor: Floor
  readonly porch: Porch
}

function hostedPorch(project: Project, ref: ElementRef): HostedPorch | undefined {
  return project.floors
    .flatMap((floor) => (floor.porches ?? []).map((porch) => ({ floor, porch })))
    .find(({ porch }) => porch.id === ref.id)
}

// A porch has one corner handle and one edge handle for each edge.
function handleId({ kind, edgeId }: PorchHandle): string {
  return `${kind}:${edgeId}`
}

/** "North-east corner" or "South edge": the compass side of the porch that the handle is on. */
function handleLabel(porch: Porch, handle: PorchHandle, northBearing = 0): string {
  // A corner stands at the start of its edge, an eighth of a turn back along the outline from the
  // side the edge faces, so north turned by as much gives the side the corner is on.
  const windingSign = Math.sign(polygonArea(porch.outline.map((edge) => edge.start)))
  const turn = handle.kind === 'corner' ? windingSign * EIGHTH_TURN : 0
  const side = outlineEdgeFacing(porch.outline, handle.edgeId, northBearing + turn) ?? ''
  const hyphenated = side.replace(/^(north|south)(?=.)/, '$1-')
  return `${hyphenated.charAt(0).toUpperCase()}${hyphenated.slice(1)} ${handle.kind}`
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
}
