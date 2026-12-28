import type { FinishRegion, FinishRegionPart } from '../model/finish-regions'
import { faceExtent, type FinishRegionInput } from './finish-region-covers'

export interface FinishRegionProblem {
  regionId: string
  partIndex: number
  problem: 'wall-not-in-scope'
}

function namesWallOutOfScope(
  input: FinishRegionInput,
  { scope }: FinishRegion,
  part: FinishRegionPart,
): boolean {
  if (part.kind !== 'band' || part.run.kind !== 'faces') return false
  return part.run.spans.some((span) => faceExtent(input, scope, span) === undefined)
}

/** The parts that name a wall side which does not face the scope of their region now. */
export function finishRegionProblems(input: FinishRegionInput): FinishRegionProblem[] {
  return (input.regions ?? []).flatMap((region) =>
    region.parts.flatMap((part, partIndex) =>
      namesWallOutOfScope(input, region, part)
        ? [{ regionId: region.id, partIndex, problem: 'wall-not-in-scope' as const }]
        : [],
    ),
  )
}
