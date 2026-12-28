import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Floor } from '../model/types'
import { endsJoiningAnotherRoof } from './ends-joining-another-roof'
import { gableKindsOnTheRidge, roofFormOf } from './roof-form'

type EdgeKinds = Record<string, RoofEdgeKind>

/** The joined ends of a roof before and after a change to another roof of its floor. */
interface JoinedEndsChange {
  readonly before: ReadonlySet<string>
  readonly after: ReadonlySet<string>
}

function hasGable({ outline }: Roof): boolean {
  return outline.some(({ kind }) => kind === 'gable')
}

function hasKinds({ outline }: Roof, kinds: EdgeKinds): boolean {
  return outline.every((edge) => kinds[edge.id] === edge.kind)
}

/**
 * The kinds of a gable or gambrel when its joined ends change. Its ridge stays. Only an end with the
 * kind that the old joins gave takes the kind for the new ones, so an end that the user chose stays.
 * A roof that would lose its last gable keeps its kinds.
 */
function kindsWithJoinsChanged(roof: Roof, { before, after }: JoinedEndsChange): EdgeKinds {
  const given = gableKindsOnTheRidge(roof.outline, before)
  const next = gableKindsOnTheRidge(roof.outline, after)
  const stored = Object.fromEntries(roof.outline.map(({ id, kind }) => [id, kind]))
  const kinds = Object.fromEntries(
    roof.outline.map(({ id, kind }) => [id, kind === given[id] ? (next[id] ?? kind) : kind]),
  )
  return Object.values(kinds).includes('gable') ? kinds : stored
}

/** The roofs with a gable that the change left as they were. */
function untouchedRoofsWithGables(before: Floor, after: Floor): Roof[] {
  return (after.roofs ?? []).filter((roof) => hasGable(roof) && before.roofs?.includes(roof))
}

/**
 * The new kinds of each gable or gambrel whose joined ends differ between the two states of a
 * floor. The roof that was changed is never among them, because its own joins follow from the
 * other roofs. Reading the joins is the costly part, so no roof is read more often than it needs.
 */
export function gableKindsAfterChange(
  before: Floor,
  after: Floor,
): { roofId: string; kinds: EdgeKinds }[] {
  return untouchedRoofsWithGables(before, after).flatMap((roof) => {
    const joinedBefore = endsJoiningAnotherRoof(roof, before)
    if (roofFormOf(roof.outline, joinedBefore) !== 'gable') return []
    const joinedAfter = endsJoiningAnotherRoof(roof, after)
    const kinds = kindsWithJoinsChanged(roof, { before: joinedBefore, after: joinedAfter })
    return hasKinds(roof, kinds) ? [] : [{ roofId: roof.id, kinds }]
  })
}
