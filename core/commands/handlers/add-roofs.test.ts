import { describe, expect, it } from 'vitest'
import { SUPPORTED_EXTENT_MM } from '../../geometry/tolerance'
import { polygonArea } from '../../geometry/polygon'
import { acuteRoofWhoseFootprintEndsShortOfExtent } from '../../roof/roof-extent-test-support'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { checkedRoof } from '../../roof/roof-rules'
import type { Roof } from '../../model/roof'
import type { Project } from '../../model/types'
import { ADD_ROOFS, addRoofs } from './roof-commands'
import {
  BOX_ROOF_DEPTH_MM,
  BOX_ROOF_OVERHANG_MM,
  BOX_ROOF_WIDTH_MM,
  boxRoof,
} from '../testing/box-roof'
import { sampleRoofTooThinForAFace } from '../../roof/roof-samples-test-support'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  clockwiseBoxRoof,
  projectWithRoofs,
  refusalCause,
  roofDispatcher,
} from './roof-commands-test-support'

/** Smaller than the overhang, so a refused roof has every outline corner inside the extent. */
const CLEARANCE_MM = 100
const LARGE_RAKE_OVERHANG_MM = 1500

function groundRoofs(project: Project): Roof[] | undefined {
  return project.floors[0]?.roofs
}

function cornersOf(roof: Roof) {
  return roof.outline.map((edge) => edge.start)
}

type Side = 'east' | 'west' | 'north' | 'south'

const SIDES: Side[] = ['east', 'west', 'north', 'south']

/** A box roof whose `side`, grown by its overhang, ends `gapMm` short of the supported extent. */
function roofEndingShortOfExtent(side: Side, gapMm: number): Roof {
  const reachMm = SUPPORTED_EXTENT_MM - BOX_ROOF_OVERHANG_MM - gapMm
  const placement = {
    east: { westMm: reachMm - BOX_ROOF_WIDTH_MM },
    west: { westMm: -reachMm },
    north: { southMm: reachMm - BOX_ROOF_DEPTH_MM },
    south: { southMm: -reachMm },
  }[side]
  return boxRoof('roof-far', placement)
}

/** A box roof whose east side is a gable end that the large rake overhang pushes past the extent. */
function roofWhoseRakeOverhangLeavesExtent(): Roof {
  const roof = roofEndingShortOfExtent(
    'east',
    LARGE_RAKE_OVERHANG_MM - BOX_ROOF_OVERHANG_MM - CLEARANCE_MM,
  )
  const outline = roof.outline.map((edge) =>
    edge.id.endsWith('-east') ? { ...edge, kind: 'gable' as const } : edge,
  )
  return { ...roof, outline, rakeOverhang: LARGE_RAKE_OVERHANG_MM }
}

/** The roof with its first edge renamed. */
function withEdgeId(roof: Roof, id: string): Roof {
  return {
    ...roof,
    outline: roof.outline.map((edge, index) => (index === 0 ? { ...edge, id } : edge)),
  }
}

const REFUSED_COMMANDS: {
  label: string
  floorId: string
  roofs: Roof[]
  existing: Roof[]
  cause: RegExp
}[] = [
  {
    label: 'a floor id that does not exist',
    floorId: 'floor-missing',
    roofs: [boxRoof('r1')],
    existing: [],
    cause: /Floor floor-missing does not exist/,
  },
  {
    label: 'an empty list',
    floorId: GROUND_FLOOR_ID,
    roofs: [],
    existing: [],
    cause: /at least one roof/,
  },
  {
    label: 'a roof with pitch 0',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r1', { pitch: 0 })],
    existing: [],
    cause: /pitch/,
  },
  {
    label: 'a roof id that is already on the floor',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r1', { southMm: 20_000 })],
    existing: [boxRoof('r1')],
    cause: /Roof id r1 is already on floor floor-ground/,
  },
  {
    label: 'a roof id that is one of two roofs already on the floor',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r1', { southMm: 20_000 })],
    existing: [boxRoof('r0'), boxRoof('r1')],
    cause: /Roof id r1 is already on floor floor-ground/,
  },
  {
    label: 'a roof id with a colon',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r:1')],
    existing: [],
    cause: /Roof and edge ids must not contain a colon/,
  },
  {
    label: 'an edge id with a colon',
    floorId: GROUND_FLOOR_ID,
    roofs: [withEdgeId(boxRoof('r1'), 'r1:east')],
    existing: [],
    cause: /Roof and edge ids must not contain a colon/,
  },
  {
    label: 'one roof id twice in the command',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r1'), boxRoof('r1', { southMm: 20_000 })],
    existing: [],
    cause: /Roof id r1 appears twice/,
  },
]

describe('addRoofs', () => {
  it('carries its type and the floor and roofs it was given', () => {
    const roof = boxRoof('r1')

    const command = addRoofs(GROUND_FLOOR_ID, [roof])

    expect(command.type).toBe(ADD_ROOFS)
    expect(command.params).toEqual({ floorId: GROUND_FLOOR_ID, roofs: [roof] })
  })

  it('gives a floor with no roofs a roofs list that holds the new roofs in order', () => {
    const project = projectWithRoofs()
    const first = boxRoof('r1')
    const second = boxRoof('r2', { southMm: 20_000 })

    roofDispatcher(project).dispatch(addRoofs(GROUND_FLOOR_ID, [first, second]))

    expect(groundRoofs(project)).toEqual([first, second])
  })

  it('puts the new roofs after the roofs already on the floor', () => {
    const existing = boxRoof('r1')
    const project = projectWithRoofs([existing])
    const added = boxRoof('r2', { southMm: 20_000 })

    roofDispatcher(project).dispatch(addRoofs(GROUND_FLOOR_ID, [added]))

    expect(groundRoofs(project)?.map((roof) => roof.id)).toEqual(['r1', 'r2'])
  })

  it('leaves the other floors as they were', () => {
    const project = projectWithRoofs()
    const upperBefore = project.floors[1]

    roofDispatcher(project).dispatch(addRoofs(GROUND_FLOOR_ID, [boxRoof('r1')]))

    expect(project.floors[1]).toBe(upperBefore)
  })

  it('stores a clockwise roof counterclockwise, as the roof rules return it', () => {
    const project = projectWithRoofs()
    const clockwise = clockwiseBoxRoof('r1')

    roofDispatcher(project).dispatch(addRoofs(GROUND_FLOOR_ID, [clockwise]))

    const stored = groundRoofs(project)?.[0]
    expect(stored).toEqual(checkedRoof(clockwise))
    expect(polygonArea(cornersOf(stored as Roof))).toBeGreaterThan(0)
  })

  it('takes back both roofs of one command with one undo and restores them with one redo', () => {
    const project = projectWithRoofs()
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(
      addRoofs(GROUND_FLOOR_ID, [boxRoof('r1'), boxRoof('r2', { southMm: 20_000 })]),
    )

    dispatcher.undo()
    expect('roofs' in (project.floors[0] ?? {})).toBe(false)

    dispatcher.redo()
    expect(groundRoofs(project)?.map((roof) => roof.id)).toEqual(['r1', 'r2'])
  })

  it.each([
    [1, 'Add roof'],
    [2, 'Add roofs'],
  ])('describes the command for %i roofs as "%s"', (count, description) => {
    const roofs = Array.from({ length: count }, (_, index) =>
      boxRoof(`r${index}`, { southMm: index * 20_000 }),
    )

    expect(addRoofs(GROUND_FLOOR_ID, roofs).description).toBe(description)
  })
})

describe('addRoofs when the roofs do not fit the document', () => {
  it.each(SIDES)(
    'accepts a roof whose %s overhang ends just inside the supported extent',
    (side) => {
      const project = projectWithRoofs()

      roofDispatcher(project).dispatch(
        addRoofs(GROUND_FLOOR_ID, [roofEndingShortOfExtent(side, CLEARANCE_MM)]),
      )

      expect(groundRoofs(project)).toHaveLength(1)
    },
  )

  it.each(SIDES)(
    'refuses a roof whose %s overhang ends just outside the supported extent, and names the rule',
    (side) => {
      const project = projectWithRoofs()
      const before = structuredClone(project)
      const roof = roofEndingShortOfExtent(side, -CLEARANCE_MM)

      const cause = refusalCause(roofDispatcher(project), addRoofs(GROUND_FLOOR_ID, [roof]))

      expect(cause.message).toMatch(/extent/i)
      expect(project).toEqual(before)
    },
  )

  it('accepts a roof whose abutting side lies on the supported extent', () => {
    const project = projectWithRoofs()
    const roof = boxRoof('roof-edge', { westMm: SUPPORTED_EXTENT_MM - BOX_ROOF_WIDTH_MM })
    const outline = roof.outline.map((edge) =>
      edge.id.endsWith('-east') ? { ...edge, kind: 'abutting' as const } : edge,
    )

    roofDispatcher(project).dispatch(addRoofs(GROUND_FLOOR_ID, [{ ...roof, outline }]))

    expect(groundRoofs(project)).toHaveLength(1)
  })

  it('accepts a roof whose abutting north side lies on the supported extent', () => {
    const project = projectWithRoofs()
    const roof = boxRoof('roof-edge', { southMm: SUPPORTED_EXTENT_MM - BOX_ROOF_DEPTH_MM })
    const outline = roof.outline.map((edge) =>
      edge.id.endsWith('-north') ? { ...edge, kind: 'abutting' as const } : edge,
    )

    roofDispatcher(project).dispatch(addRoofs(GROUND_FLOOR_ID, [{ ...roof, outline }]))

    expect(groundRoofs(project)).toHaveLength(1)
  })

  it('grows a gable end by the rake overhang when it is larger than the overhang', () => {
    const project = projectWithRoofs()
    const before = structuredClone(project)
    const roof = roofWhoseRakeOverhangLeavesExtent()

    const cause = refusalCause(roofDispatcher(project), addRoofs(GROUND_FLOOR_ID, [roof]))

    expect(cause.message).toMatch(/extent/i)
    expect(project).toEqual(before)
  })

  it('refuses an acute-cornered roof whose footprint leaves the extent while its outline stays inside', () => {
    const project = projectWithRoofs()
    const before = structuredClone(project)
    const roof = acuteRoofWhoseFootprintEndsShortOfExtent(-CLEARANCE_MM)

    const cause = refusalCause(roofDispatcher(project), addRoofs(GROUND_FLOOR_ID, [roof]))

    expect(cause.message).toMatch(/extent/i)
    expect(project).toEqual(before)
  })

  it('refuses a roof whose outline is too thin to give a face, saying the roof has no face', () => {
    const project = projectWithRoofs()
    const before = structuredClone(project)

    const cause = refusalCause(
      roofDispatcher(project),
      addRoofs(GROUND_FLOOR_ID, [sampleRoofTooThinForAFace()]),
    )

    expect(cause.message).toMatch(/no face/)
    expect(project).toEqual(before)
  })

  it.each(REFUSED_COMMANDS)('throws and changes nothing for $label', (refused) => {
    const project = projectWithRoofs(refused.existing)
    const before = structuredClone(project)

    const cause = refusalCause(roofDispatcher(project), addRoofs(refused.floorId, refused.roofs))

    expect(cause.message).toMatch(refused.cause)
    expect(project).toEqual(before)
  })

  it('refuses a roof id that is already on another floor', () => {
    const project = projectWithRoofs([boxRoof('r1')])
    const before = structuredClone(project)

    const cause = refusalCause(
      roofDispatcher(project),
      addRoofs(UPPER_FLOOR_ID, [boxRoof('r1', { southMm: 20_000 })]),
    )

    expect(cause.message).toMatch(/Roof id r1 is already on floor floor-ground/)
    expect(project).toEqual(before)
  })

  it('refuses a roof id that is already a porch on any floor', () => {
    const project = projectWithRoofs()
    project.floors[1] = { ...project.floors[1]!, porches: [samplePorch()] }
    const before = structuredClone(project)

    const cause = refusalCause(
      roofDispatcher(project),
      addRoofs(GROUND_FLOOR_ID, [boxRoof('porch-sample')]),
    )

    expect(cause.message).toMatch(/Roof id porch-sample is already a porch on floor floor-upper/)
    expect(project).toEqual(before)
  })

  it('refuses a roof id that is one of two porches on the floor', () => {
    const project = projectWithRoofs()
    project.floors[0] = {
      ...project.floors[0]!,
      porches: [samplePorch({ id: 'porch-other' }), samplePorch()],
    }
    const before = structuredClone(project)

    const cause = refusalCause(
      roofDispatcher(project),
      addRoofs(GROUND_FLOOR_ID, [boxRoof('porch-sample')]),
    )

    expect(cause.message).toMatch(/Roof id porch-sample is already a porch on floor floor-ground/)
    expect(project).toEqual(before)
  })

  it('adds a roof to a floor whose porches all have other ids', () => {
    const project = projectWithRoofs()
    project.floors[0] = { ...project.floors[0]!, porches: [samplePorch()] }

    roofDispatcher(project).dispatch(addRoofs(GROUND_FLOOR_ID, [boxRoof('r1')]))

    expect(groundRoofs(project)?.map((roof) => roof.id)).toEqual(['r1'])
  })
})
