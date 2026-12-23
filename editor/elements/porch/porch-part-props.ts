import type { Porch, PorchParameters, UnitSystem } from '../../../core'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'

export interface PorchPartProps {
  porch: Porch
  units: UnitSystem
  /**
   * The value of a text field, sent through `apply`, the live edit of that field. The field shows the
   * sentence of a rule that refuses the value.
   */
  onCommit: (parameters: PorchParameters, apply: ApplyCommand) => CommitOutcome
  /** A checkbox, a choice, or a button. A refused press shows the rule's sentence and throws nothing. */
  onPress: (parameters: PorchParameters) => void
}
