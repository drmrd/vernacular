import { EAST_STACK } from '../../../core/commands/handlers/porch-steps-beside-house-test-support'
import type { Chimney } from '../../../core/model/types'

/** The east stack moved along the south face of the house to this x. */
export function stackAt(x: number): Chimney {
  return { ...EAST_STACK, position: { x, y: EAST_STACK.position.y } }
}
