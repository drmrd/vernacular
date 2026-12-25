import { describe, expect, it } from 'vitest'

import type { CommandOf } from '../commands/command'
import { addPorch } from '../commands/handlers/porch-commands'
import { addFloor, removeFloor } from '../commands/handlers/project-commands'
import { setFloorCeilingHeight, setFloorElevation } from '../commands/handlers/project-commands'
import { setSiteGradeElevation } from '../commands/handlers/site-commands'
import { addWall } from '../commands/handlers/wall-commands'
import type { ProjectCommandMap } from '../commands/project-command-map'
import { dispatcherFor } from '../commands/testing/room-record-fixtures'
import { createEmptyProject, createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Floor, Project } from '../model/types'
import { createPorch } from '../porch/create-porch'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { porchNodeOfId } from './porch-reuse-test-support'
import { porchSceneNode, type PorchSceneNode } from './porch-scene-node'
import type { SceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const GROUND = 'ground'
const UPPER = 'upper'
const CEILING_MM = 2700
const UPPER_ELEVATION_MM = 3000
const GRADE_MM = -500
const GRADE_UNDER_UPPER_MM = -3500
const DECK_DROP_MM = 150
const DECK_TOP_MM = -150
const PIER_HEIGHT_MM = 750
const PIER_TOP_MM = 600

function porchOf(id: string, pierHeight = PIER_HEIGHT_MM): Porch {
  return createPorch({
    id,
    edges: [
      { id: 'south', start: { x: 0, y: 0 } },
      { id: 'east', start: { x: 8000, y: 0 } },
      { id: 'north', start: { x: 8000, y: 2400 }, kind: 'attached' },
      { id: 'west', start: { x: 0, y: 2400 } },
    ],
    deckDrop: DECK_DROP_MM,
    supports: {
      shape: 'square',
      columnWidth: 150,
      maximumSpacing: 2400,
      pierHeight,
      pierWidth: 300,
    },
    railing: { height: 900 },
    steps: [{ id: 'flight', edgeId: 'south', position: 4000, width: 1200, treadDepth: 280 }],
    roof: { pitch: 0.25, overhang: 300 },
  })
}

function floorOf(id: string, elevation: number, extra: Partial<Floor> = {}): Floor {
  const floor = createFloor(id, { id, elevation, defaultCeilingHeight: CEILING_MM })
  return { ...floor, ...extra }
}

function projectOf(floors: Floor[], gradeElevation: number): Project {
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...empty, floors, site: { gradeElevation } }
}

/** Two stories with the porch on the upper one, built by the commands the application runs. */
function twoStories(porch: Porch) {
  const dispatcher = dispatcherFor(projectOf([floorOf(GROUND, 0)], 0))
  const upper = { id: UPPER, elevation: UPPER_ELEVATION_MM, defaultCeilingHeight: CEILING_MM }
  dispatcher.dispatch(addFloor('Upper', upper))
  dispatcher.dispatch(setSiteGradeElevation(GRADE_MM))
  dispatcher.dispatch(addPorch(UPPER, porch))
  return dispatcher
}

const porchIn = (graph: SceneGraph, porchId = 'upper-porch'): PorchSceneNode =>
  porchNodeOfId(nodesOf(graph, porchKind), porchId)

const derived = (project: Project, porchId?: string): PorchSceneNode =>
  porchIn(createSceneGraphDeriver()(project), porchId)

const upperNodeOf = (porch: Porch): PorchSceneNode => derived(twoStories(porch).committed())

/** The same porch on the same floor, derived as if no story stood under it. */
const atGrade = (porch: Porch): PorchSceneNode =>
  porchSceneNode(porch, {
    floor: floorOf(UPPER, UPPER_ELEVATION_MM),
    gradeElevation: GRADE_MM,
  })

const spansOf = (parts: readonly { bottom: number; top: number }[]): number[][] =>
  parts.map(({ bottom, top }) => [bottom, top])

const bottomsOf = (parts: readonly { bottom: number }[]): number[] => [
  ...new Set(parts.map(({ bottom }) => bottom)),
]

describe('a porch over another story', () => {
  const porch = porchOf('upper-porch')

  it('has no apron', () => {
    expect(upperNodeOf(porch).aprons).toEqual([])
  })

  it('stands each pier on its deck, up to the pier height above it', () => {
    const piers = spansOf(upperNodeOf(porch).piers)

    expect(piers).toEqual(atGrade(porch).piers.map(() => [DECK_TOP_MM, PIER_TOP_MM]))
  })

  it('keeps the whole outline for the edge of its deck', () => {
    const { deck } = upperNodeOf(porch)

    expect(deck?.edge).toEqual(deck?.outline)
  })

  it('keeps the columns, railing, beams, ceiling, and roof it has at grade', () => {
    const { columns, railings, beams, ceiling, roof } = upperNodeOf(porch)

    const reference = atGrade(porch)

    expect({ columns, railings, beams, ceiling, roof }).toEqual({
      columns: reference.columns,
      railings: reference.railings,
      beams: reference.beams,
      ceiling: reference.ceiling,
      roof: reference.roof,
    })
  })

  it('has no piers and no apron with a pier height of 0, and starts its columns at the deck', () => {
    const node = upperNodeOf(porchOf('upper-porch', 0))

    expect([node.piers, node.aprons]).toEqual([[], []])
    expect(bottomsOf(node.columns)).toEqual([DECK_TOP_MM])
  })

  it('leaves the apron and the piers to grade to a porch on the story below', () => {
    const dispatcher = twoStories(porchOf('upper-porch', 0))
    dispatcher.dispatch(addPorch(GROUND, porchOf('lower-porch', 0)))

    const lower = derived(dispatcher.committed(), 'lower-porch')
    const upper = derived(dispatcher.committed())

    expect(bottomsOf(lower.aprons)).toEqual([GRADE_MM])
    expect(bottomsOf(lower.piers)).toEqual([GRADE_MM])
    expect([upper.piers, upper.aprons]).toEqual([[], []])
  })

  it('still runs its flight of steps down to grade', () => {
    const { flights } = upperNodeOf(porch)

    expect(flights).toEqual(atGrade(porch).flights)
    expect(bottomsOf(flights)).toEqual([GRADE_UNDER_UPPER_MM])
  })
})

describe('a porch over a lower floor that is partly in the ground', () => {
  const porch = porchOf('upper-porch')

  it('keeps its apron and piers to grade over a basement', () => {
    const basement = floorOf(GROUND, -2400, { defaultCeilingHeight: 2200 })
    const floors = [basement, floorOf(UPPER, 0, { porches: [porch] })]

    const node = derived(projectOf(floors, GRADE_MM))

    expect(bottomsOf(node.aprons)).toEqual([GRADE_MM])
    expect(bottomsOf(node.piers)).toEqual([GRADE_MM])
  })

  it('has no apron and no piers to grade over a floor more than half out of the ground', () => {
    const lower = floorOf(GROUND, -800, { defaultCeilingHeight: 2300 })
    const floors = [lower, floorOf(UPPER, 1600, { porches: [porch] })]

    const node = derived(projectOf(floors, 0))

    expect(node.aprons).toEqual([])
    expect(bottomsOf(node.piers)).toEqual([DECK_TOP_MM])
  })
})

interface StoryEdit {
  change: string
  setup: readonly CommandOf<ProjectCommandMap>[]
  edit: CommandOf<ProjectCommandMap>
  apronBefore: boolean
}

const STORY_EDITS: readonly StoryEdit[] = [
  {
    change: 'the grade rises past half of the story below',
    setup: [],
    edit: setSiteGradeElevation(1400),
    apronBefore: false,
  },
  {
    change: 'the story below sinks into the ground',
    setup: [],
    edit: setFloorElevation(GROUND, -1900),
    apronBefore: false,
  },
  {
    change: 'the ceiling below rises out of the ground',
    setup: [setSiteGradeElevation(1400)],
    edit: setFloorCeilingHeight(GROUND, 2900),
    apronBefore: true,
  },
  {
    change: 'the story below is deleted',
    setup: [],
    edit: removeFloor(GROUND),
    apronBefore: false,
  },
]

describe('a warm scene graph deriver with a porch on an upper story', () => {
  it.each(STORY_EDITS)('follows when $change', ({ setup, edit, apronBefore }) => {
    const dispatcher = twoStories(porchOf('upper-porch'))
    setup.forEach((command) => dispatcher.dispatch(command))
    const derive = createSceneGraphDeriver()
    const hasApron = (): boolean => {
      const graph = derive(dispatcher.committed())
      expect(graph).toStrictEqual(createSceneGraphDeriver()(dispatcher.committed()))
      return porchIn(graph).aprons.length > 0
    }

    expect(hasApron()).toBe(apronBefore)
    dispatcher.dispatch(edit)
    expect(hasApron()).toBe(!apronBefore)
    dispatcher.undo()
    expect(hasApron()).toBe(apronBefore)
  })

  it('keeps the porch node after an edit to the walls of the story below', () => {
    const dispatcher = twoStories(porchOf('upper-porch'))
    const derive = createSceneGraphDeriver()
    const before = porchIn(derive(dispatcher.committed()))

    dispatcher.dispatch(addWall(GROUND, { x: 0, y: 6000 }, { x: 4000, y: 6000 }))
    const after = porchIn(derive(dispatcher.committed()))

    expect(after).toBe(before)
    expect(after.aprons).toEqual([])
  })
})
