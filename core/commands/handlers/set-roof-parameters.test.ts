import { describe, expect, it } from 'vitest'
import { SUPPORTED_EXTENT_MM } from '../../geometry/tolerance'
import type { Roof } from '../../model/roof'
import type { Project } from '../../model/types'
import { roofBody } from '../../roof/roof-body'
import { MAXIMUM_ROOF_OVERHANG_MM, MAXIMUM_ROOF_PITCH } from '../../roof/roof-rules'
import { BOX_ROOF_OVERHANG_MM, BOX_ROOF_WIDTH_MM, boxRoof } from '../testing/box-roof'
import {
  SET_ROOF_PARAMETERS,
  removeRoof,
  setRoofOutline,
  setRoofParameters,
  type RoofParameters,
} from './roof-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  projectWithRoofs,
  refusalOf,
  roofDispatcher,
} from './roof-commands-test-support'

const PLATE_HEIGHT_MM = 2700
const STEEP_PITCH = 0.75
const SMALL_OVERHANG_MM = 300
const SMALL_RAKE_OVERHANG_MM = 200
const NEW_PLATE_HEIGHT_MM = 3000
/** A pitch just past the largest the roof rules allow. */
const TOO_STEEP_PITCH = MAXIMUM_ROOF_PITCH + 0.01
const TOO_LONG_OVERHANG_MM = MAXIMUM_ROOF_OVERHANG_MM + 1
/** The larger overhang is `BOX_ROOF_OVERHANG_MM + 2 * CLEARANCE_MM`, so the footprint ends `CLEARANCE_MM` past the extent. */
const CLEARANCE_MM = 100
const LARGER_OVERHANG_MM = BOX_ROOF_OVERHANG_MM + 2 * CLEARANCE_MM
/** Far enough south of the first roof that the two never overlap. */
const SECOND_ROOF_SOUTH_MM = 20_000
const SCRUB_PITCHES = [0.55, 0.6, 0.65, 0.7, 0.75]
const EXTENSIONS = { houseNote: 'kept' }

const PARAMETERS: RoofParameters = {
  pitch: STEEP_PITCH,
  overhang: SMALL_OVERHANG_MM,
  rakeOverhang: SMALL_RAKE_OVERHANG_MM,
  plateHeight: NEW_PLATE_HEIGHT_MM,
}

const WITHOUT_PLATE_HEIGHT: RoofParameters = {
  pitch: STEEP_PITCH,
  overhang: SMALL_OVERHANG_MM,
  rakeOverhang: SMALL_RAKE_OVERHANG_MM,
}

/** The box roof with a name, a plate height, and extensions, so an edit can show what else stays. */
function namedRoof(id: string): Roof {
  return {
    ...boxRoof(id),
    name: 'Main block',
    plateHeight: PLATE_HEIGHT_MM,
    extensions: EXTENSIONS,
  }
}

function secondRoof(): Roof {
  return boxRoof('r2', { southMm: SECOND_ROOF_SOUTH_MM })
}

function groundRoof(project: Project, roofId = 'r1'): Roof | undefined {
  return project.floors[0]?.roofs?.find((roof) => roof.id === roofId)
}

function withPitch(pitch: number): RoofParameters {
  return { ...PARAMETERS, pitch }
}

/** A box roof whose east side, grown by the overhang, ends `gapMm` short of the extent. */
function roofEndingShortOfExtent(gapMm: number): Roof {
  const westMm = SUPPORTED_EXTENT_MM - BOX_ROOF_OVERHANG_MM - gapMm - BOX_ROOF_WIDTH_MM
  return boxRoof('r1', { westMm })
}

describe('setRoofParameters', () => {
  it('carries its type and the floor, roof, and parameters it was given', () => {
    const command = setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS)

    expect(command.type).toBe(SET_ROOF_PARAMETERS)
    expect(command.type).toBe('floor/set-roof-parameters')
    expect(command.params).toEqual({
      floorId: GROUND_FLOOR_ID,
      roofId: 'r1',
      parameters: PARAMETERS,
    })
  })

  it('replaces the four values and keeps the outline, name, and extensions', () => {
    const roof = namedRoof('r1')
    const project = projectWithRoofs([roof])

    roofDispatcher(project).dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS))

    expect(groundRoof(project)).toEqual({ ...roof, ...PARAMETERS })
  })

  it('leaves a roof with no plate height key when the parameters name none', () => {
    const project = projectWithRoofs([namedRoof('r1')])

    roofDispatcher(project).dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', WITHOUT_PLATE_HEIGHT))

    const roof = groundRoof(project)
    expect(roof).toBeDefined()
    expect(roof).not.toHaveProperty('plateHeight')
    const floor = project.floors[0]
    if (!roof || !floor) throw new Error('The project has the roof on its ground floor')
    expect(roofBody(roof, floor).plateHeight).toBe(floor.defaultCeilingHeight)
  })

  it('leaves the other roofs of the floor and the other floors as they were', () => {
    const other = secondRoof()
    const project = projectWithRoofs([boxRoof('r1'), other])
    const upperBefore = project.floors[1]

    roofDispatcher(project).dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS))

    expect(groundRoof(project, 'r2')).toBe(other)
    expect(project.floors[1]).toBe(upperBefore)
  })

  it('takes back the old values with one undo and restores the new ones with one redo', () => {
    const roof = namedRoof('r1')
    const project = projectWithRoofs([roof])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS))

    dispatcher.undo()
    expect(groundRoof(project)).toStrictEqual(roof)

    dispatcher.redo()
    expect(groundRoof(project)).toStrictEqual({ ...roof, ...PARAMETERS })
  })

  it('brings back the plate height with one undo of an edit that cleared it', () => {
    const roof = namedRoof('r1')
    const project = projectWithRoofs([roof])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', WITHOUT_PLATE_HEIGHT))

    dispatcher.undo()

    expect(groundRoof(project)).toStrictEqual(roof)
    expect(groundRoof(project)?.plateHeight).toBe(PLATE_HEIGHT_MM)
  })

  it('leaves no plate height key when the parameters carry an explicit undefined', () => {
    const project = projectWithRoofs([namedRoof('r1')])
    // A loaded file or a UI value can carry this although the type forbids it.
    const explicitlyUndefined = {
      ...PARAMETERS,
      plateHeight: undefined,
    } as unknown as RoofParameters

    roofDispatcher(project).dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', explicitlyUndefined))

    expect(Object.keys(groundRoof(project) ?? {})).not.toContain('plateHeight')
  })

  describe('given parameters that also carry the fields of another roof', () => {
    /** A whole roof is assignable to the parameters, so it can arrive with every field of it. */
    function wideParameters(): RoofParameters {
      const stranger: Roof = {
        ...boxRoof('stranger', { southMm: SECOND_ROOF_SOUTH_MM }),
        name: 'Other block',
        extensions: { houseNote: 'replaced' },
      }
      return { ...stranger, ...PARAMETERS }
    }

    it('changes only the four values and keeps the id, outline, name, and extensions', () => {
      const roof = namedRoof('r1')
      const project = projectWithRoofs([roof])

      roofDispatcher(project).dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', wideParameters()))

      expect(groundRoof(project)).toStrictEqual({ ...roof, ...PARAMETERS })
    })

    it('restores the exact prior roof with one undo and the same edit with one redo', () => {
      const roof = namedRoof('r1')
      const project = projectWithRoofs([roof])
      const dispatcher = roofDispatcher(project)
      dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', wideParameters()))

      dispatcher.undo()
      expect(groundRoof(project)).toStrictEqual(roof)

      dispatcher.redo()
      expect(groundRoof(project)).toStrictEqual({ ...roof, ...PARAMETERS })
    })
  })
})

describe('setRoofParameters as one undo step for a scrub', () => {
  it('undoes five commands in a row for one roof back to the first values', () => {
    const roof = boxRoof('r1')
    const project = projectWithRoofs([roof])
    const dispatcher = roofDispatcher(project)

    for (const pitch of SCRUB_PITCHES) {
      dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', withPitch(pitch)))
    }
    expect(groundRoof(project)?.pitch).toBe(SCRUB_PITCHES.at(-1))

    dispatcher.undo()
    expect(groundRoof(project)).toStrictEqual(roof)

    dispatcher.redo()
    expect(groundRoof(project)).toStrictEqual({ ...roof, ...withPitch(SCRUB_PITCHES.at(-1) ?? 0) })
  })

  it('starts a new step for a command on another roof', () => {
    const project = projectWithRoofs([boxRoof('r1'), secondRoof()])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS))
    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r2', PARAMETERS))

    dispatcher.undo()

    expect(groundRoof(project, 'r1')).toEqual({ ...boxRoof('r1'), ...PARAMETERS })
    expect(groundRoof(project, 'r2')).toEqual(secondRoof())
  })

  it('starts a new step for a roof with the same id on another floor', () => {
    const project = projectWithRoofs([boxRoof('r1')])
    const upper = project.floors[1]
    if (!upper) throw new Error('The project has an upper floor')
    project.floors[1] = { ...upper, roofs: [boxRoof('r1')] }
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS))
    dispatcher.dispatch(setRoofParameters(UPPER_FLOOR_ID, 'r1', PARAMETERS))

    dispatcher.undo()

    expect(groundRoof(project)).toEqual({ ...boxRoof('r1'), ...PARAMETERS })
    expect(project.floors[1]?.roofs?.[0]).toEqual(boxRoof('r1'))
  })

  it('starts a new step after a command of another type in between', () => {
    const project = projectWithRoofs([boxRoof('r1'), secondRoof()])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', withPitch(SCRUB_PITCHES[0] ?? 1)))
    dispatcher.dispatch(removeRoof(GROUND_FLOOR_ID, 'r2'))
    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS))

    dispatcher.undo()

    expect(groundRoof(project)?.pitch).toBe(SCRUB_PITCHES[0])
  })

  it('does not merge with a command of another type that names the same floor and roof', () => {
    const edit = setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS)

    expect(edit.coalesceWith?.(removeRoof(GROUND_FLOOR_ID, 'r1'))).toBeNull()
    expect(edit.coalesceWith?.(setRoofOutline(GROUND_FLOOR_ID, 'r1', []))).toBeNull()
  })
})

describe('setRoofParameters when the parameters do not fit', () => {
  it.each([
    {
      label: 'a pitch above the largest allowed',
      parameters: withPitch(TOO_STEEP_PITCH),
      rule: 'roof/pitch-range',
      message: /pitch must be above 0 and at most/,
    },
    {
      label: 'an overhang above the largest allowed',
      parameters: { ...PARAMETERS, overhang: TOO_LONG_OVERHANG_MM },
      rule: 'roof/overhang-range',
      message: /overhang must be between 0 and/,
    },
    {
      label: 'a rake overhang above the largest allowed',
      parameters: { ...PARAMETERS, rakeOverhang: TOO_LONG_OVERHANG_MM },
      rule: 'roof/overhang-range',
      message: /rake overhang must be between 0 and/,
    },
    {
      label: 'a plate height of zero',
      parameters: { ...PARAMETERS, plateHeight: 0 },
      rule: 'roof/plate-height',
      message: /plate height must be above 0/,
    },
  ])('rejects and changes nothing for $label', ({ parameters, rule, message }) => {
    const project = projectWithRoofs([boxRoof('r1')])
    const before = structuredClone(project)

    const rejection = refusalOf(
      roofDispatcher(project),
      setRoofParameters(GROUND_FLOOR_ID, 'r1', parameters),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })

  it('rejects and changes nothing for an overhang that carries the footprint out of the extent', () => {
    const project = projectWithRoofs([roofEndingShortOfExtent(CLEARANCE_MM)])
    const before = structuredClone(project)
    const parameters = { ...PARAMETERS, overhang: LARGER_OVERHANG_MM }

    const rejection = refusalOf(
      roofDispatcher(project),
      setRoofParameters(GROUND_FLOOR_ID, 'r1', parameters),
    )

    expect(rejection.rule).toBe('roof/supported-extent')
    expect(rejection.message).toMatch(/extent/i)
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
    const project = projectWithRoofs([boxRoof('r1')])
    const before = structuredClone(project)

    const rejection = refusalOf(
      roofDispatcher(project),
      setRoofParameters(floorId, roofId, PARAMETERS),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })
})
