import type { TurnDirection } from '../../core'
import { hasForeignModifier } from './keyboard-guard'

const TURN_KEY = 'r'

/** The way R turns, clockwise with Shift, or `null` for any other key or R with a command modifier. */
export function turnDirectionOf(event: KeyboardEvent): TurnDirection | null {
  if (hasForeignModifier(event)) return null
  if (event.key.toLowerCase() !== TURN_KEY) return null
  return event.shiftKey ? -1 : 1
}
