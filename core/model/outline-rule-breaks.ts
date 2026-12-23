import { checkedPorch, requirePierBelowBeam } from '../porch/porch-rules'
import { requireDistinctRoofFootprint } from '../roof/roof-footprint'
import { checkedRoof } from '../roof/roof-rules'
import { breaksOf, pairsOf, refsTo, type RuleBreak } from './rule-break'
import type { Floor } from './types'

function roofBreaks(roofs: Floor['roofs'] = []): RuleBreak[] {
  return [
    ...roofs.flatMap((roof) => breaksOf(refsTo('roof', roof), () => checkedRoof(roof))),
    ...pairsOf(roofs).flatMap(([one, other]) =>
      breaksOf(refsTo('roof', one, other), () => requireDistinctRoofFootprint(one, [other])),
    ),
  ]
}

function porchBreaks(floor: Floor): RuleBreak[] {
  return (floor.porches ?? []).flatMap((porch) =>
    breaksOf(refsTo('porch', porch), () => requirePierBelowBeam(floor, checkedPorch(porch))),
  )
}

/** The breaks of what has an outline of its own on the floor: its roofs and its porches. */
export function outlineRuleBreaks(floor: Floor): RuleBreak[] {
  return [...roofBreaks(floor.roofs), ...porchBreaks(floor)]
}
