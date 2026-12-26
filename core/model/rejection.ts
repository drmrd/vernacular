/** The names of the rules that add nothing to their message. */
export type RuleNameWithoutDetail =
  | RoofRuleName
  | LoopRuleName
  | PorchRuleName
  | BayRuleName
  | ChimneyRuleName
  | 'brick/joint-fits'
  | 'dimension/minimum-length'
  | 'element/translation-finite'
  | 'floor/height'
  | 'floor/missing'
  | 'floor/no-floor-above'
  | 'floor/story-fit'
  | 'name/not-empty'
  | 'opening/head-below-wall-top'
  | 'opening/host-wall'
  | 'opening/minimum-width'
  | 'opening/not-on-floor'
  | 'opening/within-wall'
  | 'paint/readable-color'
  | 'site/ground-level'
  | 'site/location'
  | 'site/timezone'
  | 'wall/minimum-length'
  | 'wall/thickness-from-profile'
  | 'session/closed'
  | 'session/transaction-ended'
  | 'stair/floor-above'
  | 'underlay/calibration'
  | 'underlay/opacity'

type RoofRuleName =
  | 'roof/distinct-footprint'
  | 'roof/id-separator'
  | 'roof/none-given'
  | 'roof/id-taken'
  | 'roof/not-on-floor'
  | 'roof/needs-eave'
  | 'roof/no-such-edge'
  | 'roof/edge-kinds-empty'
  | 'roof/edge-gutters-empty'
  | 'roof/pitch-range'
  | 'roof/overhang-range'
  | 'roof/plate-height'
  | 'roof/profile-break-count'
  | 'roof/break-height'
  | 'roof/upper-pitch'
  | 'roof/gutter-width'
  | 'roof/gutter-depth'
  | 'roof/gutter-on-eave'
  | 'roof/supported-extent'
  | 'roof/has-face'

type LoopRuleName =
  | 'loop/minimum-edges'
  | 'loop/finite-corners'
  | 'loop/unique-edge-ids'
  | 'loop/edge-length'
  | 'loop/convex'

type PorchRuleName =
  | 'porch/id-separator'
  | 'porch/id-taken'
  | 'porch/not-on-floor'
  | 'porch/needs-open-edge'
  | 'porch/deck-drop'
  | 'porch/plate-height'
  | 'porch/column-width'
  | 'porch/maximum-spacing'
  | 'porch/pier-height'
  | 'porch/pier-width'
  | 'porch/pier-below-beam'
  | 'porch/railing-height'
  | 'porch/steps-width'
  | 'porch/steps-tread-depth'
  | 'porch/steps-position'
  | 'porch/cheek-wall-height'
  | 'porch/cheek-wall-thickness'
  | 'porch/steps-open-edge'
  | 'porch/steps-within-edge'
  | 'porch/steps-unique-ids'
  | 'porch/steps-overlap'
  | 'porch/steps-in-the-way'
  | 'porch/steps-id-taken'
  | 'porch/no-such-steps'
  | 'porch/column-line'
  | 'porch/column-line-crossing'
  | 'porch/outline-crossing'
  | 'porch/outline-square-corners'
  | 'porch/roof-side-kind'
  | 'porch/roof-gutters-empty'
  | 'porch/no-such-roof-side'
  | 'porch/roof-cover'
  | 'porch/supported-extent'

/** The rules of a bay. Each message of a bay belongs to one of them. */
export type BayRuleName =
  | 'bay/id-taken'
  | 'bay/not-on-floor'
  | 'bay/no-such-facet'
  | 'bay/facet-named-once'
  | 'bay/host-wall'
  | 'bay/on-the-wall'
  | 'bay/width'
  | 'bay/depth'
  | 'bay/side-angle'
  | 'bay/front'
  | 'bay/wall-thickness'
  | 'bay/head-height'
  | 'bay/facet-count'
  | 'bay/bow-depth'
  | 'bay/bow-size'
  | 'bay/clear-span'
  | 'bay/window-height'
  | 'bay/window-sill'
  | 'bay/window-jamb'
  | 'bay/window-width'
  | 'bay/window-on-facet'
  | 'bay/window-projects'
  | 'bay/support'

type ChimneyRuleName =
  | 'chimney/footprint-measure'
  | 'chimney/height-above-roof'
  | 'chimney/no-overlap'

type LengthRuleName = 'length/positive' | 'length/non-negative'

/** What a length was called and the value it was given. */
interface LengthRuleDetail {
  readonly label: string
  readonly valueMm: number
}

/** What an opening would overlap on its wall. Each list keeps the order of the floor. */
interface OpeningOverlapDetail {
  readonly openingIds: readonly string[]
  readonly bayIds: readonly string[]
}

/** The detail that a rejection of each rule carries, under the name of the rule. */
interface RuleDetails
  extends
    Record<RuleNameWithoutDetail, null>,
    Record<LengthRuleName, LengthRuleDetail>,
    Record<'opening/no-overlap', OpeningOverlapDetail> {}

/** The name of a rule, in the form `area/rule`. */
export type RuleName = keyof RuleDetails

/** Why a command was refused. A test of `rule` narrows the detail to the one of that rule. */
export type Rejection<Name extends RuleName = RuleName> = {
  [N in Name]: {
    readonly rule: N
    /** A full sentence that a field can show as it is. */
    readonly message: string
    readonly detail: RuleDetails[N]
  }
}[Name]
