import { describe, expect, it } from 'vitest'
import { elementRefOf } from '../elements/element-ref-test-support'
import { pointInPolygon } from '../geometry/polygon'
import { createWall } from '../model/factories'
import type { Project, Wall } from '../model/types'
import { removeElements } from './handlers/element-commands'
import { addWall } from './handlers/wall-commands'
import {
  BLOCK,
  floorOf,
  move,
  namedRecord,
  namesShown,
  PARLOR,
  PARLOR_LABEL,
  projectOf,
  roomNamedOn,
  STUDY,
  STUDY_LABEL,
  WEST_OF_DIVIDER,
  WIDE_L,
} from './testing/room-name-fixtures'
import {
  closedWalls,
  dispatcherFor,
  GROUND_FLOOR_ID,
  rectangleCorners,
} from './testing/room-record-fixtures'

const HOUSE = closedWalls('house', rectangleCorners({ x: 0, y: 0 }, { x: 12000, y: 8000 }))
/** An L-shaped closet that stands free inside the house and has more walls than the house does. */
const CLOSET = closedWalls('closet', [
  { x: 5000, y: 3000 },
  { x: 8000, y: 3000 },
  { x: 8000, y: 4000 },
  { x: 7000, y: 4000 },
  { x: 7000, y: 5000 },
  { x: 5000, y: 5000 },
])
/** Its anchor is inside the house, beside the closet and not within the ground that its walls span. */
const HOUSE_LABEL = { name: 'Parlor', anchor: { x: 1500, y: 1500 } }
/** In the notch of the L: within the ground that the closet walls span, and outside the closet. */
const IN_THE_NOTCH = { x: 7500, y: 4500 }

/** Carries the parlor across the study and out on its far side. */
const PAST_THE_STUDY = 14000

describe('the name of a room around a closet that stands free inside it', () => {
  it.each([
    { anchor: HOUSE_LABEL.anchor, delta: { x: 15000, y: 0 } },
    { anchor: HOUSE_LABEL.anchor, delta: { x: 0, y: 10000 } },
    { anchor: HOUSE_LABEL.anchor, delta: { x: 0, y: -10000 } },
    { anchor: HOUSE_LABEL.anchor, delta: { x: -3000, y: 0 } },
    { anchor: IN_THE_NOTCH, delta: { x: 15000, y: 0 } },
  ])('stays at ($anchor.x, $anchor.y) when the closet moves by ($delta.x, $delta.y)', (row) => {
    const { anchor, delta } = row
    const floor = floorOf([...HOUSE, ...CLOSET])
    const record = namedRecord(floor, 'house-0', { ...HOUSE_LABEL, anchor })
    const project = projectOf(floor, [record])
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(move(CLOSET, delta))

    expect(project.roomRecords?.[0]?.anchor).toEqual(anchor)
    expect(roomNamedOn(project, 'house-0').name).toBe('Parlor')

    dispatcher.dispatch(addWall(GROUND_FLOOR_ID, { x: 30000, y: 0 }, { x: 31000, y: 0 }))

    expect(project.roomRecords?.[0]?.anchor).toEqual(anchor)
    expect(roomNamedOn(project, 'house-0').name).toBe('Parlor')
  })
})

describe('a room name beside a second named room that stands still', () => {
  it.each([100, 1000])(
    'stays on each room when the first is moved across the second in steps of %s mm',
    (step) => {
      const floor = floorOf([...PARLOR, ...STUDY])
      const parlor = namedRecord(floor, 'parlor-0', PARLOR_LABEL)
      const study = namedRecord(floor, 'study-0', STUDY_LABEL)
      const project = projectOf(floor, [parlor, study])
      const dispatcher = dispatcherFor(project)
      let recordsBeforeTheLastStep: Project['roomRecords']

      for (let moved = 0; moved < PAST_THE_STUDY; moved += step) {
        recordsBeforeTheLastStep = structuredClone(project.roomRecords)
        dispatcher.dispatch(move(PARLOR, { x: step, y: 0 }))
      }

      expect(project.roomRecords?.[1]).toEqual(study)
      expect(roomNamedOn(project, 'study-0').name).toBe('Study')
      expect(roomNamedOn(project, 'parlor-0').name).toBe('Parlor')

      dispatcher.undo()

      expect(project.roomRecords).toEqual(recordsBeforeTheLastStep)
    },
  )

  it('keeps the record of the second when three walls of the first are carried across it', () => {
    const floor = floorOf([...PARLOR, ...STUDY])
    const parlor = namedRecord(floor, 'parlor-0', PARLOR_LABEL)
    const study = namedRecord(floor, 'study-0', STUDY_LABEL)
    const project = projectOf(floor, [parlor, structuredClone(study)])

    dispatcherFor(project).dispatch(move(PARLOR.slice(0, 3), { x: 5000, y: 300 }))

    expect(project.roomRecords?.[0]?.anchor).toEqual({ x: 7000, y: 1800 })
    expect(project.roomRecords?.[1]).toEqual(study)
  })

  it('lets the second room follow a wall of its own that the same command moves', () => {
    const [south, east, north, west] = STUDY
    const longSides = [
      { ...south!, end: { x: 12000, y: 0 } },
      east!,
      { ...north!, start: { x: 12000, y: 3000 } },
      west!,
    ]
    const floor = floorOf([...PARLOR, ...longSides])
    const parlor = namedRecord(floor, 'parlor-0', PARLOR_LABEL)
    const study = namedRecord(floor, 'study-1', STUDY_LABEL)
    const project = projectOf(floor, [parlor, study])

    dispatcherFor(project).dispatch(move([...PARLOR, east!], { x: -2500, y: 0 }))

    const { room, name } = roomNamedOn(project, 'study-1')
    expect(name).toBe('Study')
    expect(pointInPolygon(project.roomRecords![1]!.anchor!, room.outerPolygon)).toBe(true)
  })
})

/** The walls of the study, this far north of the parlor. */
function studyNorthBy(north: number): Wall[] {
  const corners = rectangleCorners({ x: 6000, y: north }, { x: 10000, y: 3000 + north })
  return closedWalls('study', corners)
}

describe('a named room that stands still while a room with no name moves across it', () => {
  it.each([
    { step: 100, north: 0 },
    { step: 100, north: 300 },
    { step: 1000, north: 0 },
    { step: 1000, north: 300 },
  ])('keeps its record: steps of $step mm, $north mm to the north', ({ step, north }) => {
    const floor = floorOf([...PARLOR, ...studyNorthBy(north)])
    const anchor = { x: 8000, y: 1500 + north }
    const study = namedRecord(floor, 'study-0', { ...STUDY_LABEL, anchor })
    const project = projectOf(floor, [structuredClone(study)])
    const dispatcher = dispatcherFor(project)

    for (let moved = 0; moved < PAST_THE_STUDY; moved += step) {
      dispatcher.dispatch(move(PARLOR, { x: step, y: 0 }))
    }

    expect(project.roomRecords).toEqual([study])
    expect(roomNamedOn(project, 'study-0').name).toBe('Study')
    expect(roomNamedOn(project, 'parlor-0').name).toBeUndefined()
  })
})

/** Closets of 1000 mm across that stand clear of the parlor, to the east of it. */
const CLOSET_TO_THE_EAST = closedWalls(
  'closet',
  rectangleCorners({ x: 8000, y: 1000 }, { x: 9000, y: 2000 }),
)
const LONG_CLOSET = closedWalls(
  'closet',
  rectangleCorners({ x: 8000, y: -500 }, { x: 9000, y: 2000 }),
)
const CLOSET_LABEL = { name: 'Closet', anchor: { x: 8500, y: 1500 } }

const drawAcross = (x: number) => addWall(GROUND_FLOOR_ID, { x, y: 0 }, { x, y: 3000 })
const EDITS_AFTER = [
  { edit: 'a partition divides it', commands: [drawAcross(3200)] },
  {
    edit: 'its east wall is deleted and drawn again',
    commands: [removeElements([elementRefOf('wall:parlor-1')]), drawAcross(4000)],
  },
]
const CLOSETS = [
  { what: 'a closet with no name inside it', closet: CLOSET_TO_THE_EAST, label: undefined },
  { what: 'a named closet inside it', closet: CLOSET_TO_THE_EAST, label: CLOSET_LABEL },
  { what: 'a closet with no name across its wall', closet: LONG_CLOSET, label: undefined },
]

describe('a named room whose anchor another room was moved onto', () => {
  it.each(
    EDITS_AFTER.flatMap(({ edit, commands }) =>
      CLOSETS.map((closet) => ({ ...closet, edit, commands })),
    ),
  )('keeps its name when $edit, with $what', ({ closet, label, commands }) => {
    const floor = floorOf([...PARLOR, ...closet])
    const parlor = namedRecord(floor, 'parlor-0', PARLOR_LABEL)
    const closetRecords = label === undefined ? [] : [namedRecord(floor, 'closet-0', label)]
    const project = projectOf(floor, [parlor, ...closetRecords])
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(move(closet, { x: -6500, y: 0 }))

    expect(project.roomRecords?.[0]?.boundary).toEqual(parlor.boundary)

    for (const command of commands) dispatcher.dispatch(command)

    expect(roomNamedOn(project, 'parlor-3').name).toBe('Parlor')
    expect(namesShown(project)).toEqual(label === undefined ? ['Parlor'] : ['Closet', 'Parlor'])
  })

  it('keeps its name on a part with few of its walls when a wall stopped on the anchor', () => {
    const steps = [0, 1, 2, 3].flatMap((step) => [
      { x: 4000 + step * 500, y: step * 500 },
      { x: 4000 + step * 500, y: (step + 1) * 500 },
    ])
    const parlorWithSteps = closedWalls('parlor', [
      { x: 0, y: 0 },
      ...steps,
      { x: 5500, y: 3000 },
      { x: 0, y: 3000 },
    ])
    const floor = floorOf([...parlorWithSteps, ...CLOSET_TO_THE_EAST])
    const project = projectOf(floor, [namedRecord(floor, 'parlor-0', PARLOR_LABEL)])
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(move(CLOSET_TO_THE_EAST, { x: -6000, y: 0 }))
    dispatcher.dispatch(drawAcross(3500))

    const west = parlorWithSteps.at(-1)!
    expect(roomNamedOn(project, west.id).name).toBe('Parlor')
  })
})

/** Drawn apart from the L, to the south of it. */
const LOOSE_PARTITION = createWall({ x: 3000, y: -9000 }, { x: 3000, y: -6000 }, { id: 'd' })

/** With the west part and the divider, two rooms side by side, each with three walls of its own. */
const EAST_OF_DIVIDER = [
  createWall({ x: 8000, y: 0 }, { x: 8000, y: 3000 }, { id: 'be' }),
  createWall({ x: 4000, y: 0 }, { x: 8000, y: 0 }, { id: 'bs' }),
  createWall({ x: 8000, y: 3000 }, { x: 4000, y: 3000 }, { id: 'bn' }),
]
const DIVIDER = createWall({ x: 4000, y: 0 }, { x: 4000, y: 3000 }, { id: 'd' })

const PARTITIONS_MOVED_IN = [
  {
    room: 'the east arm of an L-shaped room',
    walls: [...WIDE_L, LOOSE_PARTITION],
    label: { name: 'Study', anchor: { x: 4500, y: 1500 } },
    partition: LOOSE_PARTITION,
    partitionMoves: [{ x: 0, y: 9000 }],
    half: [...WIDE_L.slice(0, 3), LOOSE_PARTITION],
    delta: { x: 14000, y: 0 },
    anchorAfter: { x: 18500, y: 1500 },
  },
  {
    room: 'the west room, its divider moved away and back',
    walls: [...WEST_OF_DIVIDER, ...EAST_OF_DIVIDER, DIVIDER],
    label: PARLOR_LABEL,
    partition: DIVIDER,
    partitionMoves: [
      { x: 0, y: 20000 },
      { x: 0, y: -20000 },
    ],
    half: [...WEST_OF_DIVIDER, DIVIDER],
    delta: { x: -14000, y: 0 },
    anchorAfter: { x: -12000, y: 1500 },
  },
]

describe('a named room that a wall already drawn is moved into', () => {
  it.each(PARTITIONS_MOVED_IN)('takes the walls of its half and goes with them: $room', (row) => {
    const floor = floorOf(row.walls)
    const namedOn = row.half[0]!.id
    const project = projectOf(floor, [namedRecord(floor, namedOn, row.label)])
    const dispatcher = dispatcherFor(project)

    for (const delta of row.partitionMoves) dispatcher.dispatch(move([row.partition], delta))

    const boundary = project.roomRecords?.[0]?.boundary ?? []
    expect(new Set(boundary.map((face) => face.wallId))).toEqual(
      new Set(row.half.map((wall) => wall.id)),
    )

    dispatcher.dispatch(move(row.half, row.delta))

    expect(project.roomRecords?.[0]?.anchor).toEqual(row.anchorAfter)
    expect(roomNamedOn(project, namedOn).name).toBe(row.label.name)
  })
})

const CLOSET_BESIDE = closedWalls(
  'free',
  rectangleCorners({ x: 4500, y: -7000 }, { x: 5500, y: -6500 }),
)
const CLOSET_BUILT_ON = [
  createWall({ x: 3000, y: -8000 }, { x: 4000, y: -8000 }, { id: 'c0' }),
  createWall({ x: 4000, y: -8000 }, { x: 4000, y: -7000 }, { id: 'c1' }),
  createWall({ x: 4000, y: -7000 }, { x: 3000, y: -7000 }, { id: 'c2' }),
]
describe('a named room that walls enclosing something are moved into', () => {
  it.each([
    { what: 'a partition and a free closet', group: [LOOSE_PARTITION, ...CLOSET_BESIDE], x: 4500 },
    { what: 'a partition with a closet', group: [LOOSE_PARTITION, ...CLOSET_BUILT_ON], x: 4900 },
    { what: 'a block of four walls', group: BLOCK, x: 4500 },
  ])('keeps its name when its half moves later: $what', ({ group, x }) => {
    const floor = floorOf([...WIDE_L, ...group])
    const study = namedRecord(floor, 'l-1', { ...STUDY_LABEL, anchor: { x, y: 1500 } })
    const project = projectOf(floor, [study])
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(move(group, { x: 0, y: 9000 }))
    dispatcher.dispatch(move([...WIDE_L.slice(0, 3), ...group], { x: 14000, y: 0 }))

    expect(project.roomRecords?.[0]?.anchor).toEqual({ x: x + 14000, y: 1500 })
    expect(roomNamedOn(project, 'l-1').name).toBe('Study')
  })
})
