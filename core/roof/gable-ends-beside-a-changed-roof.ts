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
 * The kinds of the roof when its joined ends change. Its ridge stays. Only an end with the kind that
 * the old joins gave takes the kind for the new ones, so an end that the user chose stays. A roof
 * that is no gable or gambrel keeps its kinds, and so does one that would lose its last gable.
 */
function kindsWithJoinsChanged(roof: Roof, { before, after }: JoinedEndsChange): EdgeKinds {
  const stored = Object.fromEntries(roof.outline.map(({ id, kind }) => [id, kind]))
  if (roofFormOf(roof.outline, before) !== 'gable') return stored
  const given = gableKindsOnTheRidge(roof.outline, before)
  const next = gableKindsOnTheRidge(roof.outline, after)
  const kinds = Object.fromEntries(
    roof.outline.map(({ id, kind }) => [id, kind === given[id] ? (next[id] ?? kind) : kind]),
  )
  return Object.values(kinds).includes('gable') ? kinds : stored
}

/**
 * The new kinds of each gable or gambrel whose joined ends differ between the two states of a
 * floor. The roof that was changed is never among them, because its own joins follow from the
 * other roofs.
 */
export function gableKindsAfterChange(
  before: Floor,
  after: Floor,
): { roofId: string; kinds: EdgeKinds }[] {
  return (after.roofs ?? []).filter(hasGable).flatMap((roof) => {
    const kinds = kindsWithJoinsChanged(roof, {
      before: endsJoiningAnotherRoof(roof, before),
      after: endsJoiningAnotherRoof(roof, after),
    })
    return hasKinds(roof, kinds) ? [] : [{ roofId: roof.id, kinds }]
  })
}
