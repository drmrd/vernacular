import { surfaceKey, surfaceTintHex } from '../model/paint'
import type { Project } from '../model/types'
import type { PlacedPlanPrimitive } from './plan-primitive'

/** Gives each primitive whose surface is painted the tint of that finish. Returns `placed` itself when none is. */
export function withFinishTints(
  placed: readonly PlacedPlanPrimitive[],
  paint: Project['paint'],
): readonly PlacedPlanPrimitive[] {
  const tinted = placed.map((entry) => {
    const { finish } = entry.primitive
    const treatment = finish && paint?.[surfaceKey(finish)]
    if (!treatment) return entry
    return { ...entry, primitive: { ...entry.primitive, tint: surfaceTintHex(treatment) } }
  })
  return tinted.some((entry, index) => entry !== placed[index]) ? tinted : placed
}
