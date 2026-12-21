import { describe, expect, it } from 'vitest'
import type { Porch } from '../../model/porch'
import type { RuleName } from '../../model/rejection'
import { checkedPorch } from '../../porch/porch-rules'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { boxRoof } from '../testing/box-roof'
import { ADD_PORCH, addPorch } from './porch-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  beamBottom,
  clockwisePorch,
  groundPorches,
  porchDispatcher,
  porchOnWallHeight,
  porchWithPier,
  projectWithPorches,
  refusalOf,
} from './porch-commands-test-support'

const PIER_ABOVE_WALL_HEIGHT_MM = 3000
const LOW_PLATE_HEIGHT_MM = 600
const PIER_ABOVE_LOW_PLATE_MM = 900
const DROPPED_DECK_MM = 300
const DROPPED_DECK_PLATE_HEIGHT_MM = 600
const PIER_ERROR = /Porch pier top is at or above the bottom of the porch beam/

function withoutOpenEdge(porch: Porch): Porch {
  return { ...porch, outline: porch.outline.map((edge) => ({ ...edge, kind: 'attached' })) }
}

describe('addPorch', () => {
  it('carries its type, its description, and the floor and porch it was given', () => {
    const porch = samplePorch()

    const command = addPorch(GROUND_FLOOR_ID, porch)

    expect(command.type).toBe(ADD_PORCH)
    expect(command.params).toEqual({ floorId: GROUND_FLOOR_ID, porch })
    expect(command.description).toBe('Add porch')
  })

  it('gives a floor with no porches a porches list that holds the new porch', () => {
    const project = projectWithPorches()
    const porch = samplePorch()

    porchDispatcher(project).dispatch(addPorch(GROUND_FLOOR_ID, porch))

    expect(groundPorches(project)).toEqual([checkedPorch(porch)])
  })

  it('puts the new porch after the porches already on the floor', () => {
    const project = projectWithPorches({ ground: [samplePorch({ id: 'porch-first' })] })

    porchDispatcher(project).dispatch(
      addPorch(GROUND_FLOOR_ID, samplePorch({ id: 'porch-second' })),
    )

    expect(groundPorches(project)?.map((porch) => porch.id)).toEqual([
      'porch-first',
      'porch-second',
    ])
  })

  it('leaves the other floor as it was', () => {
    const project = projectWithPorches()
    const upperBefore = project.floors[1]

    porchDispatcher(project).dispatch(addPorch(GROUND_FLOOR_ID, samplePorch()))

    expect(project.floors[1]).toBe(upperBefore)
  })

  it('stores a clockwise porch counterclockwise, as the porch rules return it', () => {
    const project = projectWithPorches()
    const clockwise = clockwisePorch('porch-clockwise')

    porchDispatcher(project).dispatch(addPorch(GROUND_FLOOR_ID, clockwise))

    const stored = groundPorches(project)?.[0]
    expect(stored).toEqual(checkedPorch(clockwise))
    expect(stored).not.toEqual(clockwise)
  })

  it('takes the porch back with one undo, leaving no porches key, and restores it with one redo', () => {
    const project = projectWithPorches()
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(addPorch(GROUND_FLOOR_ID, samplePorch()))

    dispatcher.undo()
    expect('porches' in (project.floors[0] ?? {})).toBe(false)

    dispatcher.redo()
    expect(groundPorches(project)?.map((porch) => porch.id)).toEqual(['porch-sample'])
  })
})

const REFUSED_COMMANDS: {
  label: string
  floorId: string
  porch: Porch
  ground: Porch[]
  upper: Porch[]
  groundRoofIds: string[]
  rule: RuleName
  message: RegExp
}[] = [
  {
    label: 'a floor id that does not exist',
    floorId: 'floor-missing',
    porch: samplePorch(),
    ground: [],
    upper: [],
    groundRoofIds: [],
    rule: 'floor/missing',
    message: /Floor floor-missing does not exist/,
  },
  {
    label: 'a porch with no open edge',
    floorId: GROUND_FLOOR_ID,
    porch: withoutOpenEdge(samplePorch()),
    ground: [],
    upper: [],
    groundRoofIds: [],
    rule: 'porch/needs-open-edge',
    message: /at least one open edge/,
  },
  {
    label: 'a porch id that is already a porch on the floor',
    floorId: GROUND_FLOOR_ID,
    porch: samplePorch(),
    ground: [samplePorch()],
    upper: [],
    groundRoofIds: [],
    rule: 'porch/id-taken',
    message: /Porch id porch-sample is already on floor floor-ground/,
  },
  {
    label: 'a porch id that is already a porch on another floor',
    floorId: GROUND_FLOOR_ID,
    porch: samplePorch(),
    ground: [],
    upper: [samplePorch()],
    groundRoofIds: [],
    rule: 'porch/id-taken',
    message: /Porch id porch-sample is already on floor floor-upper/,
  },
  {
    label: 'a porch id that is one of two porches on the floor',
    floorId: GROUND_FLOOR_ID,
    porch: samplePorch(),
    ground: [samplePorch({ id: 'porch-other' }), samplePorch()],
    upper: [],
    groundRoofIds: [],
    rule: 'porch/id-taken',
    message: /Porch id porch-sample is already on floor floor-ground/,
  },
  {
    label: 'a porch id that is one of two roof ids on the floor',
    floorId: GROUND_FLOOR_ID,
    porch: samplePorch(),
    ground: [],
    upper: [],
    groundRoofIds: ['roof-other', 'porch-sample'],
    rule: 'porch/id-taken',
    message: /Porch id porch-sample is already a roof on floor floor-ground/,
  },
  {
    label: 'a porch id that is a roof id on the floor',
    floorId: GROUND_FLOOR_ID,
    porch: samplePorch(),
    ground: [],
    upper: [],
    groundRoofIds: ['porch-sample'],
    rule: 'porch/id-taken',
    message: /Porch id porch-sample is already a roof on floor floor-ground/,
  },
  {
    label: 'a porch id that is a roof id on another floor',
    floorId: UPPER_FLOOR_ID,
    porch: samplePorch(),
    ground: [],
    upper: [],
    groundRoofIds: ['porch-sample'],
    rule: 'porch/id-taken',
    message: /Porch id porch-sample is already a roof on floor floor-ground/,
  },
  {
    label: 'a pier that rises above the beam on the wall height of the floor',
    floorId: GROUND_FLOOR_ID,
    porch: porchOnWallHeight({
      supports: { ...samplePorch().supports!, pierHeight: PIER_ABOVE_WALL_HEIGHT_MM },
    }),
    ground: [],
    upper: [],
    groundRoofIds: [],
    rule: 'porch/pier-below-beam',
    message: PIER_ERROR,
  },
  {
    label: 'a pier that rises above the beam on a low plate height',
    floorId: GROUND_FLOOR_ID,
    porch: porchWithPier(LOW_PLATE_HEIGHT_MM, PIER_ABOVE_LOW_PLATE_MM),
    ground: [],
    upper: [],
    groundRoofIds: [],
    rule: 'porch/pier-below-beam',
    message: PIER_ERROR,
  },
  {
    label: 'a pier top that is level with the bottom of the beam',
    floorId: GROUND_FLOOR_ID,
    porch: porchWithPier(LOW_PLATE_HEIGHT_MM, beamBottom(LOW_PLATE_HEIGHT_MM)),
    ground: [],
    upper: [],
    groundRoofIds: [],
    rule: 'porch/pier-below-beam',
    message: PIER_ERROR,
  },
  {
    label: 'a pier top that is level with the beam bottom over a dropped deck',
    floorId: GROUND_FLOOR_ID,
    porch: porchWithPier(
      DROPPED_DECK_PLATE_HEIGHT_MM,
      beamBottom(DROPPED_DECK_PLATE_HEIGHT_MM) + DROPPED_DECK_MM,
      DROPPED_DECK_MM,
    ),
    ground: [],
    upper: [],
    groundRoofIds: [],
    rule: 'porch/pier-below-beam',
    message: PIER_ERROR,
  },
]

describe('addPorch when the porch does not fit the document', () => {
  it.each(REFUSED_COMMANDS)('rejects and changes nothing for $label', (refused) => {
    const project = projectWithPorches({
      ground: refused.ground,
      upper: refused.upper,
      groundRoofs: refused.groundRoofIds.map((id) => boxRoof(id)),
    })
    const before = structuredClone(project)

    const rejection = refusalOf(porchDispatcher(project), addPorch(refused.floorId, refused.porch))

    expect(rejection.rule).toBe(refused.rule)
    expect(rejection.message).toMatch(refused.message)
    expect(project).toEqual(before)
  })

  it('accepts a pier top just below the bottom of the beam', () => {
    const project = projectWithPorches()
    const pierHeight = beamBottom(LOW_PLATE_HEIGHT_MM) - 1

    porchDispatcher(project).dispatch(
      addPorch(GROUND_FLOOR_ID, porchWithPier(LOW_PLATE_HEIGHT_MM, pierHeight)),
    )

    expect(groundPorches(project)).toHaveLength(1)
  })

  it('accepts a pier top just below the bottom of the beam over a dropped deck', () => {
    const project = projectWithPorches()
    const pierHeight = beamBottom(DROPPED_DECK_PLATE_HEIGHT_MM) + DROPPED_DECK_MM - 1

    porchDispatcher(project).dispatch(
      addPorch(
        GROUND_FLOOR_ID,
        porchWithPier(DROPPED_DECK_PLATE_HEIGHT_MM, pierHeight, DROPPED_DECK_MM),
      ),
    )

    expect(groundPorches(project)).toHaveLength(1)
  })

  it('adds a porch to a floor whose roofs all have other ids', () => {
    const project = projectWithPorches({ groundRoofs: [boxRoof('roof-one'), boxRoof('roof-two')] })

    porchDispatcher(project).dispatch(addPorch(GROUND_FLOOR_ID, samplePorch()))

    expect(groundPorches(project)?.map((porch) => porch.id)).toEqual(['porch-sample'])
  })
})
