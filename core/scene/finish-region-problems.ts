import type { FinishRegion, FinishRegionPart, WallFaceId } from '../model/finish-regions'
import { cornersOnCeiling } from './finish-region-ceiling-covers'
import {
  cornersOnFace,
  faceExtent,
  isScopeOnStory,
  outlineProblem,
  type FinishRegionInput,
} from './finish-region-covers'

export interface FinishRegionProblem {
  regionId: string
  partIndex: number
  problem: 'wall-not-in-scope' | 'outline-crosses-itself' | 'too-few-corners' | 'no-ceiling-outside'
}

function isOnCeiling({ kind }: FinishRegionPart): boolean {
  return kind === 'ceiling-band' || kind === 'ceiling-side' || kind === 'ceiling-outline'
}

/** The wall sides that a part is measured from. The run `all` names none. */
function facesNamedBy(part: Exclude<FinishRegionPart, { kind: 'outline' }>): readonly WallFaceId[] {
  if (part.kind === 'ceiling-side') return part.lines.flatMap(({ from, to }) => [from, to])
  if (part.kind === 'ceiling-outline') return part.corners
  return part.run.kind === 'faces' ? part.run.spans : []
}

function problemOfPart(
  input: FinishRegionInput,
  { scope }: FinishRegion,
  part: FinishRegionPart,
): FinishRegionProblem['problem'] | undefined {
  if (part.kind === 'outline') {
    const extent = faceExtent(input, scope, part)
    return extent === undefined
      ? 'wall-not-in-scope'
      : outlineProblem(cornersOnFace(extent, part.corners))
  }
  if (scope.kind === 'story-exterior' && isOnCeiling(part)) return 'no-ceiling-outside'
  const isOutOfScope = facesNamedBy(part).some(
    (face) => faceExtent(input, scope, face) === undefined,
  )
  if (isOutOfScope) return 'wall-not-in-scope'
  return part.kind === 'ceiling-outline'
    ? outlineProblem(cornersOnCeiling(input, scope, part.corners))
    : undefined
}

/**
 * The parts that name a wall side which does not face the scope of their region now, the outlines
 * that bound no polygon, and the ceiling parts of a region outdoors. A region of another story, or
 * of a room record that binds to no room of this one, has no problem here.
 */
export function finishRegionProblems(input: FinishRegionInput): FinishRegionProblem[] {
  return (input.regions ?? [])
    .filter(({ scope }) => isScopeOnStory(input.geometry, scope))
    .flatMap((region) =>
      region.parts.flatMap((part, partIndex) => {
        const problem = problemOfPart(input, region, part)
        return problem === undefined ? [] : [{ regionId: region.id, partIndex, problem }]
      }),
    )
}
