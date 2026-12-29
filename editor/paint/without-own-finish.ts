import {
  exteriorRegionRef,
  outdoorFaceDrawList,
  outdoorSidesOf,
  surfaceDrawnAs,
  surfaceKey,
  type Project,
  type StoryExterior,
  type SurfaceEntryChange,
  type SurfaceRef,
} from '../../core'

/** What decides where the paint of a story's walls shows. */
export interface StoryWallPaint extends StoryExterior {
  readonly paint: Project['paint']
}

interface WallSide {
  wallId: string
  side: 'left' | 'right'
}

/** Every gable is looked at: one can show a whole side where the wall under it has no outdoor face. */
function drawsWholeSideOutdoors({ wallId, side }: WallSide, story: StoryWallPaint): boolean {
  const wholeSide = surfaceKey({ kind: 'wall-face', wallId, side })
  const isOutdoors = outdoorSidesOf(story.outdoorFaces, wallId).includes(side)
  const drawLists = [
    ...(isOutdoors ? [outdoorFaceDrawList(wallId, side, story.floorId)] : []),
    ...story.gableWalls.map((gable) => [gable.outside, ...gable.outsideFallbacks] as const),
  ]
  return drawLists.some((list) => surfaceKey(surfaceDrawnAs(story.paint, list)) === wholeSide)
}

/**
 * The changes that remove the entries of these whole sides and leave the look of the outdoor faces
 * and gables that draw them.
 */
export function withoutOwnFinish(
  sides: readonly WallSide[],
  story: StoryWallPaint,
): SurfaceEntryChange[] {
  return sides.flatMap(({ wallId, side }) => {
    const surface: SurfaceRef = { kind: 'wall-face', wallId, side }
    const treatment = story.paint?.[surfaceKey(surface)]
    if (treatment === undefined) return []
    return drawsWholeSideOutdoors({ wallId, side }, story)
      ? [{ surface }, { surface: exteriorRegionRef(wallId, side), treatment }]
      : [{ surface }]
  })
}
