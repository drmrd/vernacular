import {
  insideCornersOf,
  outlineCornerFacing,
  outlineEdgeFacing,
  pointsCoincide,
  type Porch,
  type PorchEdge,
  type PorchHandle,
} from '../../../core'
import { namedBySide } from '../compass-side-names'
import { porchRoofSideNames } from './porch-roof-side-names'

/** The id of a handle: a porch has one corner handle and one edge handle for each edge. */
export function porchHandleId({ kind, edgeId }: Pick<PorchHandle, 'kind' | 'edgeId'>): string {
  return `${kind}:${edgeId}`
}

interface TitledHandle {
  readonly id: string
  readonly title: string
}

function hasTitle(name: string, title: string): boolean {
  return name === title || name.startsWith(`${title} `)
}

/**
 * The names of the handles, which keep the names already given. Every other handle is named by its
 * title, with a number after the names already given where the title repeats.
 */
function namesAfter(
  given: ReadonlyMap<string, string>,
  handles: readonly TitledHandle[],
): Map<string, string> {
  const repeats = (title: string): number =>
    [...given.values()].filter((name) => hasTitle(name, title)).length +
    handles.filter((handle) => handle.title === title).length
  return handles.reduce((names, { id, title }) => {
    const earlier = [...names.values()].filter((name) => hasTitle(name, title)).length
    return names.set(id, repeats(title) === 1 ? title : `${title} ${earlier + 1}`)
  }, new Map(given))
}

// The ids of the edges that start at an inside corner of the porch.
function insideCornerEdgeIds({ outline }: Porch): ReadonlySet<string> {
  const insideCorners = insideCornersOf(outline.map(({ start }) => start))
  const startsAtInsideCorner = ({ start }: PorchEdge): boolean =>
    insideCorners.some((corner) => pointsCoincide(corner, start))
  return new Set(outline.filter(startsAtInsideCorner).map(({ id }) => id))
}

/** "South edge" or "Northeast inside corner": the compass side of the porch that the handle is on. */
function handleTitler(
  porch: Porch,
  northBearing: number | undefined,
): (handle: PorchHandle) => string {
  const insideCornerEdges = insideCornerEdgeIds(porch)
  return ({ kind, edgeId }) => {
    if (kind === 'edge') {
      const side = outlineEdgeFacing(porch.outline, edgeId, northBearing) ?? 'north'
      return namedBySide(side, 'edge')
    }
    const side = outlineCornerFacing(porch.outline, edgeId, northBearing) ?? 'north'
    return namedBySide(side, insideCornerEdges.has(edgeId) ? 'inside corner' : 'corner')
  }
}

/**
 * The name of each handle of a porch wound counterclockwise, by handle id. An edge that starts a roof
 * side has the name of its row in the roof group, and the other handles are numbered after those.
 */
export function porchHandleNames(
  porch: Porch,
  handles: readonly PorchHandle[],
  northBearing: number | undefined,
): ReadonlyMap<string, string> {
  const rows = porchRoofSideNames(porch, northBearing)
  const given = new Map(
    [...rows].map(([edgeId, name]) => [porchHandleId({ kind: 'edge', edgeId }), name]),
  )
  const titleOf = handleTitler(porch, northBearing)
  const others = handles
    .filter((handle) => !given.has(porchHandleId(handle)))
    .map((handle) => ({ id: porchHandleId(handle), title: titleOf(handle) }))
  return namesAfter(given, others)
}
