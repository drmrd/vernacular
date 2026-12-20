import { describe, expect, it } from 'vitest'
import type { Roof, RoofBreak } from '../../model/roof'
import type { Project } from '../../model/types'
import { boxRoof } from '../testing/box-roof'
import { roofParametersOf, setRoofParameters, type RoofParameters } from './roof-commands'
import {
  GROUND_FLOOR_ID,
  projectWithRoofs,
  refusalOf,
  roofDispatcher,
} from './roof-commands-test-support'

const PLATE_HEIGHT_MM = 2700
const STEEP_PITCH = 0.75
const SMALL_OVERHANG_MM = 300
const SMALL_RAKE_OVERHANG_MM = 200
const NEW_PLATE_HEIGHT_MM = 3000
const BREAK_HEIGHT_MM = 1000
const HIGHER_BREAK_HEIGHT_MM = 1500
const GENTLE_PITCH_ABOVE = 0.25
const SCRUB_BREAK_HEIGHTS = [1400, 1300, 1200, 1100, 1000]
const EXTENSIONS = { houseNote: 'kept' }

const BREAK: RoofBreak = { height: BREAK_HEIGHT_MM, pitchAbove: GENTLE_PITCH_ABOVE }
const DECK: RoofBreak = { height: BREAK_HEIGHT_MM, pitchAbove: 0 }

const PARAMETERS = {
  pitch: STEEP_PITCH,
  overhang: SMALL_OVERHANG_MM,
  rakeOverhang: SMALL_RAKE_OVERHANG_MM,
  plateHeight: NEW_PLATE_HEIGHT_MM,
}

/** The four parameters with one break, as a roof edit carries it. */
function withBreaks(...breaks: RoofBreak[]) {
  return { ...PARAMETERS, profile: { breaks } }
}

/** The box roof with a name, a plate height, and extensions, so an edit can show what else stays. */
function plainRoof(): Roof {
  return {
    ...boxRoof('r1'),
    name: 'Main block',
    plateHeight: PLATE_HEIGHT_MM,
    extensions: EXTENSIONS,
  }
}

/** The plain roof with a gentle break at 1.5 m, so an edit can show what happens to a profile. */
function profiledRoof(): Roof {
  return { ...plainRoof(), profile: { breaks: [{ ...BREAK, height: HIGHER_BREAK_HEIGHT_MM }] } }
}

function groundRoof(project: Project): Roof | undefined {
  return project.floors[0]?.roofs?.find((roof) => roof.id === 'r1')
}

describe('setRoofParameters with a profile', () => {
  it('sets the break with the four values and keeps the outline, name, and extensions', () => {
    const roof = plainRoof()
    const project = projectWithRoofs([roof])

    roofDispatcher(project).dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', withBreaks(BREAK)))

    expect(groundRoof(project)).toStrictEqual({
      ...roof,
      ...PARAMETERS,
      profile: { breaks: [BREAK] },
    })
  })

  it('sets a deck, a pitch above of 0', () => {
    const project = projectWithRoofs([plainRoof()])

    roofDispatcher(project).dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', withBreaks(DECK)))

    expect(groundRoof(project)?.profile).toStrictEqual({ breaks: [DECK] })
  })

  it('replaces the break of a roof that has one', () => {
    const project = projectWithRoofs([profiledRoof()])

    roofDispatcher(project).dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', withBreaks(BREAK)))

    expect(groundRoof(project)?.profile).toStrictEqual({ breaks: [BREAK] })
  })

  it('takes the profile of a roof that had none away again with one undo', () => {
    const roof = plainRoof()
    const project = projectWithRoofs([roof])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', withBreaks(BREAK)))

    dispatcher.undo()
    expect(groundRoof(project)).toStrictEqual(roof)

    dispatcher.redo()
    expect(groundRoof(project)?.profile).toStrictEqual({ breaks: [BREAK] })
  })

  it('brings back the earlier break with one undo of an edit that changed it', () => {
    const roof = profiledRoof()
    const project = projectWithRoofs([roof])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', withBreaks(DECK)))
    expect(groundRoof(project)?.profile).toStrictEqual({ breaks: [DECK] })

    dispatcher.undo()

    expect(groundRoof(project)).toStrictEqual(roof)
  })

  it('undoes a scrub of the break height in a row back to the first break', () => {
    const roof = profiledRoof()
    const project = projectWithRoofs([roof])
    const dispatcher = roofDispatcher(project)

    for (const height of SCRUB_BREAK_HEIGHTS) {
      const scrubbed = withBreaks({ ...BREAK, height })
      dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', scrubbed))
    }
    expect(groundRoof(project)?.profile?.breaks[0]?.height).toBe(SCRUB_BREAK_HEIGHTS.at(-1))

    dispatcher.undo()
    expect(groundRoof(project)).toStrictEqual(roof)
  })
})

describe('setRoofParameters with no profile among the parameters', () => {
  it('clears the profile of a roof that has one and keeps the rest', () => {
    const roof = profiledRoof()
    const project = projectWithRoofs([roof])

    roofDispatcher(project).dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS))

    const cleared = groundRoof(project)
    expect(cleared).not.toHaveProperty('profile')
    expect(cleared).toStrictEqual({ ...plainRoof(), ...PARAMETERS })
  })

  it('brings the profile back with one undo and clears it again with one redo', () => {
    const roof = profiledRoof()
    const project = projectWithRoofs([roof])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS))

    dispatcher.undo()
    expect(groundRoof(project)).toStrictEqual(roof)

    dispatcher.redo()
    expect(groundRoof(project)).not.toHaveProperty('profile')
  })

  it('leaves no profile key when the parameters carry an explicit undefined', () => {
    const project = projectWithRoofs([profiledRoof()])
    // The types forbid the key with no value, but a command read from a file can carry it.
    const explicitlyUndefined = { ...PARAMETERS, profile: undefined } as unknown as RoofParameters

    roofDispatcher(project).dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', explicitlyUndefined))

    expect(Object.keys(groundRoof(project) ?? {})).not.toContain('profile')
  })
})

describe('setRoofParameters with a profile the roof rules refuse', () => {
  it.each([
    {
      label: 'a pitch above equal to the new pitch',
      parameters: withBreaks({ ...BREAK, pitchAbove: STEEP_PITCH }),
      rule: 'roof/upper-pitch',
      message: /upper pitch/i,
    },
    {
      label: 'a negative pitch above',
      parameters: withBreaks({ ...BREAK, pitchAbove: -GENTLE_PITCH_ABOVE }),
      rule: 'roof/upper-pitch',
      message: /upper pitch/i,
    },
    {
      label: 'a break height of 0',
      parameters: withBreaks({ ...BREAK, height: 0 }),
      rule: 'roof/break-height',
      message: /break height/i,
    },
    {
      label: 'two breaks, because one is the limit',
      parameters: withBreaks(BREAK, { height: HIGHER_BREAK_HEIGHT_MM, pitchAbove: 0 }),
      rule: 'roof/profile-break-count',
      message: /exactly one break/i,
    },
    {
      label: 'no break at all',
      parameters: withBreaks(),
      rule: 'roof/profile-break-count',
      message: /exactly one break/i,
    },
  ])('rejects and changes nothing for $label', ({ parameters, rule, message }) => {
    const project = projectWithRoofs([profiledRoof()])
    const before = structuredClone(project)

    const rejection = refusalOf(
      roofDispatcher(project),
      setRoofParameters(GROUND_FLOOR_ID, 'r1', parameters),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })
})

describe('roofParametersOf with a profile', () => {
  it('returns the profile along with the four values', () => {
    const roof = profiledRoof()

    expect(roofParametersOf(roof)).toStrictEqual({
      pitch: roof.pitch,
      overhang: roof.overhang,
      rakeOverhang: roof.rakeOverhang,
      plateHeight: roof.plateHeight,
      profile: roof.profile,
    })
  })

  it('copies the profile, so an edit of the roof afterward does not reach the parameters', () => {
    const roof = profiledRoof()
    const { profile } = roofParametersOf(roof) as Pick<Roof, 'profile'>

    expect(profile).toStrictEqual(roof.profile)
    expect(profile).not.toBe(roof.profile)
    expect(profile?.breaks[0]).not.toBe(roof.profile?.breaks[0])
  })
})
