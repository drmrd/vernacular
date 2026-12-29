import {
  exteriorRegionRef,
  outdoorFaceDrawList,
  outdoorSidesOf,
  surfaceDrawnAs,
  surfaceKey,
  type OutdoorFace,
  type Project,
  type SurfaceEntryChange,
  type SurfaceRef,
} from '../../core'

/** What decides where the paint of a story's walls shows. */
export interface StoryWallPaint {
  readonly paint: Project['paint']
  readonly floorId: string
  readonly outdoorFaces: readonly OutdoorFace[]
}

interface WallSide {
  wallId: string
  side: 'left' | 'right'
}

function drawsWholeSideOutdoors({ wallId, side }: WallSide, story: StoryWallPaint): boolean {
  if (!outdoorSidesOf(story.outdoorFaces, wallId).includes(side)) return false
  const drawn = surfaceDrawnAs(story.paint, outdoorFaceDrawList(wallId, side, story.floorId))
  return surfaceKey(drawn) === surfaceKey({ kind: 'wall-face', wallId, side })
}

/** The changes that remove the entries of these whole sides and leave the look of their outdoor faces. */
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
