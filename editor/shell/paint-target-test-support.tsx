// Test-only support for the inspector suites. Nothing outside a test imports this.
import { useEntitySurfaceBridge } from '../paint/use-entity-surface-bridge'

/** Moves the paint target with the selection, as the shell does. */
export function PaintTarget() {
  useEntitySurfaceBridge()
  return null
}
