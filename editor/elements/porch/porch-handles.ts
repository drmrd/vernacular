import {
  acceptedPorch,
  distanceToSegment,
  dot,
  leftNormal,
  porchHandleChangeRefusal,
  porchHandles,
  porchResized,
  porchResizeRefusal,
  porchRuleRefusal,
  setPorchOutlineAndSteps,
  shift,
  stepsAfterResize,
  subtract,
  withResizedEdgesMarked,
  woundStoredPorch,
  type ProjectCommand,
  type ElementRef,
  type Floor,
  type Point,
  type Porch,
  type PorchEdge,
  type PorchHandle,
  type Project,
} from '../../../core'
import type { ElementHandles, HandleGesture } from '../element-handles'
import { porchHandleId, porchHandleNames } from './porch-handle-names'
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

interface GrabbedPorch extends HostedPorch {
  readonly handle: PorchHandle
}

/** The porch at the gesture's start and the handle that the gesture moves. */
function grabbedPorch({ project, ref, handleId: id }: HandleGesture): GrabbedPorch | undefined {
  const hosted = hostedPorch(project, ref)
  if (hosted === undefined) return undefined
  const handle = porchHandles(hosted.porch).find((candidate) => porchHandleId(candidate) === id)
  return handle && { ...hosted, handle }
}

interface HandleChange extends GrabbedPorch {
  readonly point: Point
  readonly resized: PorchEdge[]
}

/** The grabbed porch, the point of its handle, and the outline that the handle there gives it. */
function handleChange(grabbed: GrabbedPorch, point: Point): HandleChange | undefined {
  const resized = porchResized(grabbed.porch, grabbed.handle, point)
  return resized && { ...grabbed, point, resized }
}

/** Why the house does not allow the change, if it does not. */
function houseRefusal(project: Project, { floor, porch, resized }: HandleChange) {
  return porchHandleChangeRefusal(project, floor.id, porch, { ...porch, outline: resized })
}

/** The porch with the resized outline, its edges marked again and the steps fitted to it. */
function porchAfter({ floor, porch, handle, point, resized }: HandleChange): Porch {
  const outline = withResizedEdgesMarked(porch, resized, floor.walls)
  return { ...porch, outline, steps: stepsAfterResize(porch, { handle, point, outline }) }
}

/**
 * The command for a resized outline. A porch the rules refuse gives none, so a drag stops at the
 * last outline that held.
 */
function resizeCommand(change: HandleChange): ProjectCommand | undefined {
  const porch = porchAfter(change)
  const { id, outline, steps } = porch
  return acceptedPorch(porch) && setPorchOutlineAndSteps(change.floor.id, id, { outline, steps })
}

/**
 * Why the house or a rule of the porch refuses the handle at the point. The house is asked first,
 * about the outline that `porchResized` gives. For a porch with inside corners `porchResized` has
 * by then asked the porch rules itself.
 */
function handleRefusal(gesture: HandleGesture, point: Point): string | undefined {
  const grabbed = grabbedPorch(gesture)
  if (grabbed === undefined) return undefined
  const change = handleChange(grabbed, point)
  if (change === undefined) return porchResizeRefusal(grabbed.porch, grabbed.handle, point)
  const refusal = houseRefusal(gesture.project, change)
  return refusal ? porchRefusalSentence(refusal) : porchRuleRefusal(porchAfter(change))
}

/**
 * The point moved square to the grabbed edge onto the line of each other side parallel to it. The
 * corners of a porch with handles are square, so every second side is parallel.
 */
function levelPoints(gesture: HandleGesture, point: Point): Point[] {
  const grabbed = grabbedPorch(gesture)
  if (grabbed?.handle.kind !== 'edge') return []
  const { outline } = grabbed.porch
  const index = outline.findIndex((edge) => edge.id === grabbed.handle.edgeId)
  const [edge, next, ...others] = [...outline.slice(index), ...outline.slice(0, index)]
  if (edge === undefined || next === undefined) return []
  const normal = leftNormal(edge.start, next.start)
  return others
    .filter((_side, at) => at % 2 === 0)
    .map((side) => shift(point, normal, dot(subtract(side.start, point), normal)))
}

/** The handle of the edge of the porch that the point lies on, or else is nearest to. */
function edgeHandleAt(project: Project, ref: ElementRef, point: Point): string | undefined {
  const outline = hostedPorch(project, ref)?.porch.outline ?? []
  const [nearest] = outline
    .map(({ id, start }, index) => {
      const end = (outline[index + 1] ?? outline[0])?.start ?? start
      return { edgeId: id, gap: distanceToSegment(point, start, end) }
    })
    .sort((one, other) => one.gap - other.gap)
  return nearest && porchHandleId({ kind: 'edge', edgeId: nearest.edgeId })
}

/** The corner and edge handles of a right-angled porch, which keep its corners square. */
export const porchHandleEditing: ElementHandles = {
  handlesOf: (project, ref) => {
    const porch = hostedPorch(project, ref)?.porch
    if (porch === undefined) return []
    const handles = porchHandles(porch)
    const names = porchHandleNames(porch, handles, project.site?.northBearing)
    return handles.map((handle) => ({
      id: porchHandleId(handle),
      point: handle.point,
      label: names.get(porchHandleId(handle)) ?? '',
    }))
  },
  moveHandle: (gesture, point) => {
    const grabbed = grabbedPorch(gesture)
    const change = grabbed && handleChange(grabbed, point)
    return change && !houseRefusal(gesture.project, change) ? resizeCommand(change) : undefined
  },
  levelPoints,
  handleAt: edgeHandleAt,
  refusalSentence: handleRefusal,
  sizeSentence: (project, ref) => {
    const porch = hostedPorch(project, ref)?.porch
    return porch && porchSizeSentence(porch, project.meta.units)
  },
}
