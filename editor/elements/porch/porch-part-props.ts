import type { Porch, PorchParameters, UnitSystem } from '../../../core'

export interface PorchPartProps {
  porch: Porch
  units: UnitSystem
  /** A text field commit. A refused value throws, and the field shows the rule's sentence. */
  onCommit: (parameters: PorchParameters) => void
  /** A checkbox, a choice, or a button. A refused press shows the rule's sentence and throws nothing. */
  onPress: (parameters: PorchParameters) => void
}
