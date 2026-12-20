/** The names of the rules that add nothing to their message. */
export type RuleNameWithoutDetail = RoofRuleName | 'rule/unnamed'

type RoofRuleName =
  | 'roof/id-separator'
  | 'roof/none-given'
  | 'roof/id-taken'
  | 'roof/not-on-floor'
  | 'roof/needs-eave'
  | 'roof/no-such-edge'
  | 'roof/edge-kinds-empty'
  | 'roof/pitch-range'
  | 'roof/overhang-range'
  | 'roof/plate-height'
  | 'roof/profile-break-count'
  | 'roof/break-height'
  | 'roof/upper-pitch'
  | 'roof/supported-extent'
  | 'roof/has-face'

type LengthRuleName = 'length/positive' | 'length/non-negative'

/** What a length was called and the value it was given. */
interface LengthRuleDetail {
  readonly label: string
  readonly valueMm: number
}

/** The detail that a rejection of each rule carries, under the name of the rule. */
interface RuleDetails
  extends Record<RuleNameWithoutDetail, null>, Record<LengthRuleName, LengthRuleDetail> {}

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
