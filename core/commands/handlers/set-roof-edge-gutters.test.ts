import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import * as core from '../../index'
import type { Roof, RoofGutter } from '../../model/roof'
import type { Project } from '../../model/types'
import { solidTreatment, surfaceKey } from '../../model/paint'
import { boxRoof } from '../testing/box-roof'
import {
  SET_ROOF_EDGE_GUTTERS,
  setRoofEdgeGutters,
  setRoofOutline,
  setRoofParameters,
} from './roof-commands'
import {
  GROUND_FLOOR_ID,
  projectWithRoofs,
  refusalOf,
  roofDispatcher,
} from './roof-commands-test-support'

const SOUTH = 'r1-south'
const EAST = 'r1-east'
const NORTH = 'r1-north'
const WEST = 'r1-west'
const MISSING = 'r1-missing'
const EAVES = [SOUTH, EAST, NORTH, WEST]
const GUTTER: RoofGutter = { kind: 'box', width: 200, depth: 125, liner: 'terne' }
const OTHER_GUTTER: RoofGutter = { kind: 'box', width: 150, depth: 100, liner: 'copper' }
const PARAMETERS = { pitch: 0.6, overhang: 450, rakeOverhang: 450 }
const SHIFT_MM = 500

/** The box roof with a gable at its west end, so one edge cannot take a gutter. */
function roofWithWestGable(): Roof {
  const roof = boxRoof('r1')
  const outline = roof.outline.map((edge) =>
    edge.id === WEST ? { ...edge, kind: 'gable' as const } : edge,
  )
  return { ...roof, outline }
}

function houseWith(roof: Roof = boxRoof('r1')) {
  const project = projectWithRoofs([roof])
  return { project, dispatcher: roofDispatcher(project) }
}

function groundRoof(project: Project): Roof {
  const roof = project.floors[0]?.roofs?.[0]
  if (roof === undefined) throw new Error('The ground floor has no roof')
  return roof
}

/** The gutter of each edge that has one, by edge id. */
function guttersOf(project: Project): Record<string, RoofGutter> {
  return Object.fromEntries(
    groundRoof(project).outline.flatMap((edge) =>
      'gutter' in edge ? [[edge.id, edge.gutter as RoofGutter]] : [],
    ),
  )
}

const setGutters = (gutters: Record<string, RoofGutter | null>) =>
  setRoofEdgeGutters(GROUND_FLOOR_ID, 'r1', gutters)

const ALL_EAVES = Object.fromEntries(EAVES.map((edge) => [edge, GUTTER]))

describe('setRoofEdgeGutters', () => {
  it('carries its type and the floor, roof, and gutters it was given', () => {
    const command = setGutters({ [SOUTH]: GUTTER, [EAST]: null })

    expect(command.type).toBe(SET_ROOF_EDGE_GUTTERS)
    expect(command.type).toBe('floor/set-roof-edge-gutters')
    expect(command.params).toEqual({
      floorId: GROUND_FLOOR_ID,
      roofId: 'r1',
      gutters: { [SOUTH]: GUTTER, [EAST]: null },
    })
  })

  it('is exported from the core entry point', () => {
    expect(core.SET_ROOF_EDGE_GUTTERS).toBe('floor/set-roof-edge-gutters')
    expect(core.setRoofEdgeGutters).toBe(setRoofEdgeGutters)
  })

  it('gives the named edge its gutter and changes nothing else on the roof', () => {
    const { project, dispatcher } = houseWith()
    const roof = boxRoof('r1')

    dispatcher.dispatch(setGutters({ [SOUTH]: GUTTER }))

    const outline = roof.outline.map((edge) =>
      edge.id === SOUTH ? { ...edge, gutter: GUTTER } : edge,
    )
    expect(groundRoof(project)).toStrictEqual({ ...roof, outline })
  })

  it('replaces the gutter that an edge has', () => {
    const { project, dispatcher } = houseWith()
    dispatcher.dispatch(setGutters({ [SOUTH]: GUTTER }))

    dispatcher.dispatch(setGutters({ [SOUTH]: OTHER_GUTTER }))

    expect(guttersOf(project)).toEqual({ [SOUTH]: OTHER_GUTTER })
  })

  it('takes the gutter off an edge given null and keeps the others', () => {
    const { project, dispatcher } = houseWith()
    dispatcher.dispatch(setGutters({ [SOUTH]: GUTTER, [EAST]: GUTTER }))

    dispatcher.dispatch(setGutters({ [SOUTH]: null }))

    expect(guttersOf(project)).toStrictEqual({ [EAST]: GUTTER })
  })

  it('sets the gutters of four eaves as one undo step', () => {
    const { project, dispatcher } = houseWith()

    dispatcher.dispatch(setGutters(ALL_EAVES))

    expect(guttersOf(project)).toEqual(ALL_EAVES)
    dispatcher.undo()
    expect(groundRoof(project)).toStrictEqual(boxRoof('r1'))
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('makes two commands in a row two undo steps', () => {
    const { project, dispatcher } = houseWith()
    dispatcher.dispatch(setGutters({ [SOUTH]: GUTTER }))
    dispatcher.dispatch(setGutters({ [SOUTH]: OTHER_GUTTER }))

    dispatcher.undo()

    expect(guttersOf(project)).toEqual({ [SOUTH]: GUTTER })
  })

  it('is its own undo step after a parameter edit of the same roof', () => {
    const { project, dispatcher } = houseWith()
    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS))
    dispatcher.dispatch(setGutters({ [SOUTH]: GUTTER }))

    dispatcher.undo()

    expect(guttersOf(project)).toEqual({})
    expect(groundRoof(project).pitch).toBe(PARAMETERS.pitch)
  })

  it('leaves the saved finishes as they were when the last gutter goes', () => {
    const { project, dispatcher } = houseWith()
    dispatcher.dispatch(setGutters({ [SOUTH]: GUTTER }))
    const finish = solidTreatment(colorFromHex('#2f6f4f'), 'matte')
    const paint = { [surfaceKey({ kind: 'roof-gutter', roofId: 'r1' })]: finish }
    project.paint = paint

    dispatcher.dispatch(setGutters({ [SOUTH]: null }))

    expect(guttersOf(project)).toEqual({})
    expect(project.paint).toBe(paint)
  })
})

describe('setRoofEdgeGutters and other roof edits', () => {
  it('has its gutters kept by a parameter edit', () => {
    const { project, dispatcher } = houseWith()
    dispatcher.dispatch(setGutters({ [SOUTH]: GUTTER }))

    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS))

    expect(guttersOf(project)).toEqual({ [SOUTH]: GUTTER })
  })

  it('has its gutters kept by an outline edit of the same edges', () => {
    const { project, dispatcher } = houseWith()
    dispatcher.dispatch(setGutters({ [SOUTH]: GUTTER }))
    const moved = groundRoof(project).outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x + SHIFT_MM, y: edge.start.y },
    }))

    dispatcher.dispatch(setRoofOutline(GROUND_FLOOR_ID, 'r1', moved))

    expect(groundRoof(project).outline[0]?.start.x).toBe(SHIFT_MM)
    expect(guttersOf(project)).toEqual({ [SOUTH]: GUTTER })
  })
})

describe('setRoofEdgeGutters when the gutters do not fit', () => {
  it.each([
    {
      label: 'an edge id that is not in the outline',
      gutters: { [MISSING]: GUTTER },
      rule: 'roof/no-such-edge',
    },
    {
      label: 'an empty gutters record',
      gutters: {},
      rule: 'roof/edge-gutters-empty',
    },
    {
      label: 'a gutter with no width',
      gutters: { [SOUTH]: { ...GUTTER, width: 0 } },
      rule: 'roof/gutter-width',
    },
    {
      label: 'a gutter wider than a gutter can be',
      gutters: { [SOUTH]: { ...GUTTER, width: 601 } },
      rule: 'roof/gutter-width',
    },
    {
      label: 'a gutter as deep as the eave',
      gutters: { [SOUTH]: { ...GUTTER, depth: 200 } },
      rule: 'roof/gutter-depth',
    },
    {
      label: 'a gutter for a gable edge beside one for an eave',
      gutters: { [SOUTH]: GUTTER, [WEST]: GUTTER },
      rule: 'roof/gutter-on-eave',
    },
  ])('rejects and changes nothing for $label', ({ gutters, rule }) => {
    const { project, dispatcher } = houseWith(roofWithWestGable())
    const before = structuredClone(project)

    const rejection = refusalOf(dispatcher, setGutters(gutters as Record<string, RoofGutter>))

    expect(rejection.rule).toBe(rule)
    expect(project).toStrictEqual(before)
  })

  it('rejects and changes nothing for a roof that is not on the floor', () => {
    const { project, dispatcher } = houseWith()
    const before = structuredClone(project)

    const rejection = refusalOf(
      dispatcher,
      setRoofEdgeGutters(GROUND_FLOOR_ID, 'r9', { [SOUTH]: GUTTER }),
    )

    expect(rejection.rule).toBe('roof/not-on-floor')
    expect(project).toStrictEqual(before)
  })
})
