import { checkBayPlace } from '../../bay/bay-rules'
import { checkBayWindows } from '../../bay/bay-window-rules'
import { bayRejection } from '../../bay/bay-rejection'
import { requireRule, RuleError } from '../../model/require-rule'
import type { Project } from '../../model/types'
import type { CommandHandler } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { ADD_BAY, type AddBayParams, type BayCommands } from './bay-commands'
import { mapTargetFloor } from './map-target-floor'
import { requireFloor } from './require-floor'

function requireNoRefusal(refusal: string | undefined): void {
  if (refusal !== undefined) throw new RuleError(bayRejection(refusal))
}

function requireNoBayIdTaken(state: Project, bayId: string): void {
  for (const floor of state.floors) {
    requireRule(
      !floor.bays?.some((existing) => existing.id === bayId),
      'bay/id-taken',
      `Bay id ${bayId} is already on floor ${floor.id}`,
    )
  }
}

// A floor that had no `bays` key loses it again on undo.
const addBayHandler: CommandHandler<Project, AddBayParams> = {
  apply(state, { floorId, bay }) {
    const floor = requireFloor(state, floorId)
    requireNoBayIdTaken(state, bay.id)
    requireNoRefusal(checkBayPlace(bay, floor))
    requireNoRefusal(checkBayWindows(bay))
    mapTargetFloor(state, floorId, (target) => ({ ...target, bays: [...(target.bays ?? []), bay] }))
  },
}

export function registerBayCommands(registry: CommandRegistrar<Project, BayCommands>): void {
  registry.register(ADD_BAY, addBayHandler)
}
