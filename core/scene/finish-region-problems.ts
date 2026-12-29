import type { FinishRegion, FinishRegionPart } from '../model/finish-regions'
import {
  faceExtent,
  isScopeOnStory,
  outlineProblem,
  type FinishRegionInput,
} from './finish-region-covers'

export interface FinishRegionProblem {
  regionId: string
  partIndex: number
  problem: 'wall-not-in-scope' | 'outline-crosses-itself' | 'too-few-corners'
}

function problemOfPart(
  input: FinishRegionInput,
  { scope }: FinishRegion,
  part: FinishRegionPart,
): FinishRegionProblem['problem'] | undefined {
  if (part.kind === 'outline') {
    const extent = faceExtent(input, scope, part)
    return extent === undefined ? 'wall-not-in-scope' : outlineProblem(extent, part.corners)
  }
  if (part.kind !== 'band' || part.run.kind !== 'faces') return undefined
  const isOutOfScope = part.run.spans.some((span) => faceExtent(input, scope, span) === undefined)
  return isOutOfScope ? 'wall-not-in-scope' : undefined
}

/**
 * The parts that name a wall side which does not face the scope of their region now, and the
 * outlines that bound no polygon. A region of another story, or of a room record that binds to no
 * room of this one, has no problem here.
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
