import type { Porch, PorchParameters, UnitSystem } from '../../../core'
import type { CommitOutcome } from '../../plan/rejection-message'

export interface PorchPartProps {
  porch: Porch
  units: UnitSystem
  /** A text field commit. The field shows the sentence of a rule that refuses the value. */
  onCommit: (parameters: PorchParameters) => CommitOutcome
  /** A checkbox, a choice, or a button. A refused press shows the rule's sentence and throws nothing. */
  onPress: (parameters: PorchParameters) => void
}
