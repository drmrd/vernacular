import { removableElements } from '../elements/element-edit'
import type { ElementKindRegistry } from '../elements/element-kind'
import { elementKey, type ElementRef } from '../elements/element-ref'
import type { Floor, Project } from '../model/types'
import { BAY_KIND_ID } from '../scene/bay-node-id'
import { DIMENSION_KIND_ID } from '../scene/dimension-kind'
import { OPENING_KIND_ID } from '../scene/opening-kind'
import { WALL_KIND_ID } from '../scene/wall-kind'
import { buildClipboardSnapshot, type ClipboardSnapshot } from './clipboard'

/** What a copy or a cut takes from a selection. */
export type ClipboardTake =
  | {
      status: 'taken'
      snapshot: ClipboardSnapshot
      /** The selected elements that a user can remove and that the snapshot does not hold. */
      leftOut: readonly ElementRef[]
    }
  | { status: 'several-stories' }
  | { status: 'nothing' }

/** The element references of what a snapshot holds, or of the copies that a paste makes from it. */
export function clipboardElements(entities: ClipboardSnapshot): ElementRef[] {
  return [
    ...entities.walls.map((wall) => ({ kind: WALL_KIND_ID, id: wall.id })),
    ...entities.openings.map((opening) => ({ kind: OPENING_KIND_ID, id: opening.id })),
    ...entities.dimensions.map((dimension) => ({ kind: DIMENSION_KIND_ID, id: dimension.id })),
    ...(entities.bays ?? []).map((bay) => ({ kind: BAY_KIND_ID, id: bay.id })),
  ]
}

function withOnlySelected(floor: Floor, selectedKeys: ReadonlySet<string>): Floor {
  const isSelected = (kind: string, id: string) => selectedKeys.has(elementKey({ kind, id }))
  return {
    ...floor,
    walls: floor.walls.filter((wall) => isSelected(WALL_KIND_ID, wall.id)),
    dimensions: floor.dimensions.filter(({ id }) => isSelected(DIMENSION_KIND_ID, id)),
  }
}

/** Takes the walls and dimensions among `elements` from the one story on which they stand. */
export function takeForClipboard(
  project: Readonly<Project>,
  kinds: ElementKindRegistry,
  elements: readonly ElementRef[],
): ClipboardTake {
  const selectedKeys = new Set(elements.map(elementKey))
  const [story, ...otherStories] = project.floors
    .map((floor) => withOnlySelected(floor, selectedKeys))
    .filter((floor) => floor.walls.length + floor.dimensions.length > 0)
  if (story === undefined) return { status: 'nothing' }
  if (otherStories.length > 0) return { status: 'several-stories' }
  const ids = [...story.walls, ...story.dimensions].map(({ id }) => id)
  const snapshot = buildClipboardSnapshot(story, ids)
  const takenKeys = new Set(clipboardElements(snapshot).map(elementKey))
  const leftOut = removableElements(kinds, elements).filter(
    (element) => !takenKeys.has(elementKey(element)),
  )
  return { status: 'taken', snapshot, leftOut }
}
