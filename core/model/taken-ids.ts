import { requireRule } from './require-rule'
import { breaksOf, refsTo, type RuleBreak } from './rule-break'
import type { Roof } from './roof'
import type { Floor, Project } from './types'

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

/** The breaks of the stored roofs, porches, and bays, each asked as if it came after those before it. */
export function takenIdBreaks({ floors }: StandingFloors): RuleBreak[] {
  return floors.flatMap((floor, floorIndex) => {
    const earlier = floors.slice(0, floorIndex)
    const { roofs = [], porches = [], bays = [] } = floor
    return [
      ...roofs.flatMap((roof, index) => {
        const before: Floor = { ...floor, roofs: roofs.slice(0, index), porches: [] }
        return breaksOf(refsTo('roof', roof), () =>
          requireNoRoofIdTaken({ floors: [...earlier, before] }, [roof]),
        )
      }),
      ...porches.flatMap((porch, index) => {
        const before: Floor = { ...floor, porches: porches.slice(0, index) }
        return breaksOf(refsTo('porch', porch), () =>
          requireNoPorchIdTaken({ floors: [...earlier, before] }, porch.id),
        )
      }),
      ...bays.flatMap((bay, index) => {
        const before: Floor = { ...floor, bays: bays.slice(0, index) }
        return breaksOf(refsTo('bay', bay), () =>
          requireNoBayIdTaken({ floors: [...earlier, before] }, bay.id),
        )
      }),
    ]
  })
}
