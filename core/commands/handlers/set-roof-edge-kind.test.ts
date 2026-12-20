import { describe, expect, it } from 'vitest'
import type { Roof, RoofEdgeKind } from '../../model/roof'
import type { Project } from '../../model/types'
import { boxRoof } from '../testing/box-roof'
import { SET_ROOF_EDGE_KIND, setRoofEdgeKinds } from './roof-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  projectWithRoofs,
  refusalOf,
  roofDispatcher,
} from './roof-commands-test-support'

const PLATE_HEIGHT_MM = 2700
const SOUTH = 'r1-south'
const EAST = 'r1-east'
const NORTH = 'r1-north'
const WEST = 'r1-west'
const MISSING = 'r1-missing'
/** Far enough south of the first roof that the two never overlap. */
const SECOND_ROOF_SOUTH_MM = 20_000
const GABLE_ENDS: Record<string, RoofEdgeKind> = { [EAST]: 'gable', [WEST]: 'gable' }

/** The box roof with a name and a plate height, so a kind edit can show what else stays. */
function hipRoof(): Roof {
  return { ...boxRoof('r1'), name: 'Main block', plateHeight: PLATE_HEIGHT_MM }
}

/** The same roof with the kind of each named edge replaced. */
function withKinds(roof: Roof, kinds: Record<string, RoofEdgeKind>): Roof {
  return {
    ...roof,
    outline: roof.outline.map((edge) => ({ ...edge, kind: kinds[edge.id] ?? edge.kind })),
  }
}

function groundRoof(project: Project): Roof | undefined {
  return project.floors[0]?.roofs?.find((roof) => roof.id === 'r1')
}

function kindsOf(roof: Roof | undefined): (RoofEdgeKind | undefined)[] {
  return roof?.outline.map((edge) => edge.kind) ?? []
}

describe('setRoofEdgeKinds', () => {
  it('carries its type and the floor, roof, and kinds it was given', () => {
    const command = setRoofEdgeKinds(GROUND_FLOOR_ID, 'r1', GABLE_ENDS)

    expect(command.type).toBe(SET_ROOF_EDGE_KIND)
    expect(command.type).toBe('floor/set-roof-edge-kind')
    expect(command.params).toEqual({ floorId: GROUND_FLOOR_ID, roofId: 'r1', kinds: GABLE_ENDS })
  })

  it('turns the hip roof into the gable roof and keeps every other field', () => {
    const hip = hipRoof()
    const project = projectWithRoofs([hip])

    roofDispatcher(project).dispatch(setRoofEdgeKinds(GROUND_FLOOR_ID, 'r1', GABLE_ENDS))

    expect(groundRoof(project)).toEqual(withKinds(hip, GABLE_ENDS))
  })

  it('keeps the kind of an edge that is not named', () => {
    const hip = withKinds(hipRoof(), { [SOUTH]: 'abutting' })
    const project = projectWithRoofs([hip])

    roofDispatcher(project).dispatch(setRoofEdgeKinds(GROUND_FLOOR_ID, 'r1', { [EAST]: 'gable' }))

    expect(kindsOf(groundRoof(project))).toEqual(['abutting', 'gable', 'eave', 'eave'])
  })

  it('names one edge on a roof that has another edge with the id `constructor`', () => {
    const roof = hipRoof()
    roof.outline = roof.outline.map((edge) =>
      edge.id === SOUTH ? { ...edge, id: 'constructor' } : edge,
    )
    const project = projectWithRoofs([roof])

    roofDispatcher(project).dispatch(setRoofEdgeKinds(GROUND_FLOOR_ID, 'r1', { [EAST]: 'gable' }))

    expect(kindsOf(groundRoof(project))).toEqual(['eave', 'gable', 'eave', 'eave'])
  })

  it('takes the gable ends back to a hip with one undo and restores them with one redo', () => {
    const hip = hipRoof()
    const project = projectWithRoofs([hip])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofEdgeKinds(GROUND_FLOOR_ID, 'r1', GABLE_ENDS))

    dispatcher.undo()
    expect(groundRoof(project)).toEqual(hip)

    dispatcher.redo()
    expect(groundRoof(project)).toEqual(withKinds(hip, GABLE_ENDS))
  })

  it('leaves the other roofs of the floor and the other floors as they were', () => {
    const other = boxRoof('r2', { southMm: SECOND_ROOF_SOUTH_MM })
    const project = projectWithRoofs([hipRoof(), other])
    const upperBefore = project.floors[1]

    roofDispatcher(project).dispatch(setRoofEdgeKinds(GROUND_FLOOR_ID, 'r1', GABLE_ENDS))

    expect(project.floors[0]?.roofs?.find((roof) => roof.id === 'r2')).toBe(other)
    expect(project.floors[1]).toBe(upperBefore)
  })

  it('makes two commands in a row two undo steps', () => {
    const hip = hipRoof()
    const project = projectWithRoofs([hip])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofEdgeKinds(GROUND_FLOOR_ID, 'r1', { [EAST]: 'gable' }))
    dispatcher.dispatch(setRoofEdgeKinds(GROUND_FLOOR_ID, 'r1', { [WEST]: 'gable' }))

    dispatcher.undo()
    expect(groundRoof(project)).toEqual(withKinds(hip, { [EAST]: 'gable' }))

    dispatcher.undo()
    expect(groundRoof(project)).toEqual(hip)
  })
})

describe('setRoofEdgeKinds when the kinds do not fit', () => {
  it.each([
    {
      label: 'an edge id that is not in the outline',
      kinds: { [MISSING]: 'gable' } as Record<string, RoofEdgeKind>,
      rule: 'roof/no-such-edge',
      message: new RegExp(MISSING),
    },
    {
      label: 'a known edge id next to one that is not in the outline',
      kinds: { [EAST]: 'gable', [MISSING]: 'gable' } as Record<string, RoofEdgeKind>,
      rule: 'roof/no-such-edge',
      message: new RegExp(MISSING),
    },
    {
      label: 'an empty kinds record',
      kinds: {} as Record<string, RoofEdgeKind>,
      rule: 'roof/edge-kinds-empty',
      message: /needs an edge/,
    },
    {
      label: 'a result with no eave',
      kinds: {
        [SOUTH]: 'gable',
        [EAST]: 'gable',
        [NORTH]: 'gable',
        [WEST]: 'gable',
      } as Record<string, RoofEdgeKind>,
      rule: 'roof/needs-eave',
      message: /at least one eave edge/,
    },
  ])('rejects and changes nothing for $label', ({ kinds, rule, message }) => {
    const project = projectWithRoofs([hipRoof()])
    const before = structuredClone(project)

    const rejection = refusalOf(
      roofDispatcher(project),
      setRoofEdgeKinds(GROUND_FLOOR_ID, 'r1', kinds),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })

  it.each([
    {
      label: 'a floor id that does not exist',
      floorId: 'floor-missing',
      roofId: 'r1',
      rule: 'floor/missing',
      message: /Floor floor-missing does not exist/,
    },
    {
      label: 'a roof id that is not on the floor',
      floorId: GROUND_FLOOR_ID,
      roofId: 'r9',
      rule: 'roof/not-on-floor',
      message: /Roof r9 is not on floor/,
    },
    {
      label: 'a roof id that is on another floor',
      floorId: UPPER_FLOOR_ID,
      roofId: 'r1',
      rule: 'roof/not-on-floor',
      message: /Roof r1 is not on floor/,
    },
  ])('rejects and changes nothing for $label', ({ floorId, roofId, rule, message }) => {
    const project = projectWithRoofs([hipRoof()])
    const before = structuredClone(project)

    const rejection = refusalOf(
      roofDispatcher(project),
      setRoofEdgeKinds(floorId, roofId, GABLE_ENDS),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })
})
