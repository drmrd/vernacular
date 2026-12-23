import { requireRule } from './require-rule'
import type { Roof } from './roof'
import type { Project } from './types'

type StandingFloors = Pick<Project, 'floors'>

function firstDuplicate(ids: readonly string[]): string | undefined {
  return ids.find((id, index) => ids.indexOf(id) !== index)
}

// A porch's roof body takes the porch's id, so roof ids and porch ids share one space per building.
export function requireNoRoofIdTaken(state: StandingFloors, roofs: readonly Roof[]): void {
  const duplicate = firstDuplicate(roofs.map((roof) => roof.id))
  requireRule(
    duplicate === undefined,
    'roof/id-taken',
    `Roof id ${duplicate} appears twice in one command`,
  )
  for (const floor of state.floors) {
    const taken = roofs.find((roof) => floor.roofs?.some((existing) => existing.id === roof.id))
    requireRule(
      taken === undefined,
      'roof/id-taken',
      `Roof id ${taken?.id} is already on floor ${floor.id}`,
    )
    const porchClash = roofs.find((roof) => floor.porches?.some((porch) => porch.id === roof.id))
    requireRule(
      porchClash === undefined,
      'roof/id-taken',
      `Roof id ${porchClash?.id} is already a porch on floor ${floor.id}`,
    )
  }
}

export function requireNoPorchIdTaken(state: StandingFloors, porchId: string): void {
  for (const floor of state.floors) {
    requireRule(
      !floor.porches?.some((existing) => existing.id === porchId),
      'porch/id-taken',
      `Porch id ${porchId} is already on floor ${floor.id}`,
    )
    requireRule(
      !floor.roofs?.some((roof) => roof.id === porchId),
      'porch/id-taken',
      `Porch id ${porchId} is already a roof on floor ${floor.id}`,
    )
  }
}

export function requireNoBayIdTaken(state: StandingFloors, bayId: string): void {
  for (const floor of state.floors) {
    requireRule(
      !floor.bays?.some((existing) => existing.id === bayId),
      'bay/id-taken',
      `Bay id ${bayId} is already on floor ${floor.id}`,
    )
  }
}
