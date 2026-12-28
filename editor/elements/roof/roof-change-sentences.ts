import { roofEdgeFacing, type Roof } from '../../../core'

interface EndNames {
  /** The label of a roof in the element list. */
  labelOf: (roofId: string) => string
  northBearing: number | undefined
}

interface RoofsAroundAPress extends EndNames {
  before: readonly Roof[]
  after: readonly Roof[]
  pressedRoofId: string
}

/** What became of each end whose kind changed, as parts of one sentence. */
function changedEnds(before: Roof, after: Roof, { labelOf, northBearing }: EndNames): string[] {
  return after.outline.flatMap((edge, index) => {
    const old = before.outline[index]
    if (old === undefined || old.kind === edge.kind) return []
    const side = roofEdgeFacing(after, edge.id, northBearing) ?? ''
    const end = `the ${side} end of ${labelOf(after.id)}`
    if (edge.kind === 'eave') return [`${end} is now an eave`]
    const lostGutter = old.gutter === undefined ? '' : ', and its box gutter is gone'
    return [`${end} is now a gable${lostGutter}`]
  })
}

/** One sentence for each roof that the press on another one changed. */
export function roofChangeSentences({
  before,
  after,
  pressedRoofId,
  ...names
}: RoofsAroundAPress): string[] {
  return after.flatMap((roof) => {
    const old = before.find(({ id }) => id === roof.id && id !== pressedRoofId)
    const ends = old === undefined ? [] : changedEnds(old, roof, names)
    return ends.length === 0 ? [] : [`Also changed: ${ends.join('; ')}.`]
  })
}
