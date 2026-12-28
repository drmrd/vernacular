import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Floor } from '../model/types'
import { endsJoiningAnotherRoof } from './ends-joining-another-roof'
import { edgeKindsForForm, gableKindsOnTheRidge, roofFormOf } from './roof-form'

type EdgeKinds = Record<string, RoofEdgeKind>

/** The joined ends of a roof before and after a change to another roof of its floor. */
interface JoinedEndsChange {
  readonly before: ReadonlySet<string>
  readonly after: ReadonlySet<string>
}

function hasKinds({ outline }: Roof, kinds: EdgeKinds): boolean {
  return outline.every((edge) => kinds[edge.id] === edge.kind)
}

/** The rule that gave the roof its gables: the button, or the button and then "Turn ridge". */
function gableRuleOf(roof: Roof, joinedEnds: ReadonlySet<string>) {
  const isAsTheButtonLeftIt = hasKinds(roof, edgeKindsForForm(roof.outline, 'gable', joinedEnds))
  return (ends: ReadonlySet<string>): EdgeKinds =>
    isAsTheButtonLeftIt
      ? edgeKindsForForm(roof.outline, 'gable', ends)
      : gableKindsOnTheRidge(roof.outline, ends)
}

/**
 * The kinds of the roof when its joined ends change. Only a side with the kind that the rule gave
 * for the old joins takes the kind for the new ones, so a side that the user chose stays. A roof
 * that is no gable or gambrel keeps its kinds, and so does one that would lose its last gable.
 */
function kindsWithJoinsChanged(roof: Roof, { before, after }: JoinedEndsChange): EdgeKinds {
  const stored = Object.fromEntries(roof.outline.map(({ id, kind }) => [id, kind]))
  if (roofFormOf(roof.outline, before) !== 'gable') return stored
  const kindsFor = gableRuleOf(roof, before)
  const [given, next] = [kindsFor(before), kindsFor(after)]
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
  return (after.roofs ?? []).flatMap((roof) => {
    const kinds = kindsWithJoinsChanged(roof, {
      before: endsJoiningAnotherRoof(roof, before),
      after: endsJoiningAnotherRoof(roof, after),
    })
    return hasKinds(roof, kinds) ? [] : [{ roofId: roof.id, kinds }]
  })
}
