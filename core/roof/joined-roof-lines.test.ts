import { describe, expect, it } from 'vitest'
import { midpoint } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import {
  bayRoof,
  crossGableRoof,
  joinedSamplePorch,
  legARoof,
  legBRoof,
  mainRoof,
  oneStory,
  twoStory,
  VERTEX_TOLERANCE_MM,
  wingRoof,
} from './joined-roof-samples-test-support'
import {
  between,
  expectLinesAmongOthersAsAlone,
  expectLinesOfAlone,
  hasLine,
  joinedLinesOf,
  LENGTH_DIGITS,
  ofKind,
  planLength,
} from './joined-roof-lines-test-support'
import { ROOF_LINE_SAMPLE_MM } from './joined-roof-lines'
import { distanceToSegment } from './roof-face-test-support'
import { isSameLineSet } from './roof-samples-test-support'

const MAIN_ID = mainRoof().id
const GABLE_ID = crossGableRoof().id
const VALLEY_PLAN_LENGTH_MM = 3394.113
const GABLE_EAVE_LENGTH_MM = 900
const GABLE_RAKE_HALF_LENGTH_MM = 2400
const BAY_HIP_PLAN_LENGTH_MM = 974.153
const WING_RIDGE_LENGTH_MM = 4300

describe('ROOF_LINE_SAMPLE_MM', () => {
  it('is ten length tolerances, the distance sampled to each side of an edge', () => {
    expect(ROOF_LINE_SAMPLE_MM).toBe(10 * LENGTH_TOLERANCE_MM)
  })
})

describe('joinedRoofLines of a cross gable on a hip roof', () => {
  const project = oneStory([mainRoof(), crossGableRoof()])
  const mainLines = joinedLinesOf(project, MAIN_ID)
  const gableLines = joinedLinesOf(project, GABLE_ID)

  it('lists the two valleys where the gable meets the main roof on the main body', () => {
    const valleys = ofKind(mainLines, 'valley')

    expect(
      isSameLineSet(valleys, [
        between([2600, -400, 2500], [5000, 2000, 3700]),
        between([7400, -400, 2500], [5000, 2000, 3700]),
      ]),
    ).toBe(true)
    for (const valley of valleys) {
      expect(planLength(valley)).toBeCloseTo(VALLEY_PLAN_LENGTH_MM, LENGTH_DIGITS)
    }
  })

  it('keeps the main ridge and its four hips, and splits the south eave around the gable', () => {
    expect(
      isSameLineSet(ofKind(mainLines, 'ridge'), [between([3000, 3000, 4200], [7000, 3000, 4200])]),
    ).toBe(true)
    expect(
      isSameLineSet(ofKind(mainLines, 'hip'), [
        between([-400, -400, 2500], [3000, 3000, 4200]),
        between([10400, -400, 2500], [7000, 3000, 4200]),
        between([10400, 6400, 2500], [7000, 3000, 4200]),
        between([-400, 6400, 2500], [3000, 3000, 4200]),
      ]),
    ).toBe(true)
    const southEaves = ofKind(mainLines, 'eave').filter(
      ({ from, to }) => from.y === -400 && to.y === -400,
    )
    expect(
      isSameLineSet(southEaves, [
        between([-400, -400, 2500], [2600, -400, 2500]),
        between([7400, -400, 2500], [10400, -400, 2500]),
      ]),
    ).toBe(true)
  })

  it('lists the visible gable ridge, ending where it dies into the main roof', () => {
    expect(
      isSameLineSet(ofKind(gableLines, 'ridge'), [
        between([5000, -1300, 3700], [5000, 2000, 3700]),
      ]),
    ).toBe(true)
  })

  it('lists the gable eaves in front of the main roof and the south rakes in two segments', () => {
    const eaves = ofKind(gableLines, 'eave')
    const rakes = ofKind(gableLines, 'rake')

    expect(
      isSameLineSet(eaves, [
        between([2600, -1300, 2500], [2600, -400, 2500]),
        between([7400, -1300, 2500], [7400, -400, 2500]),
      ]),
    ).toBe(true)
    for (const eave of eaves)
      expect(planLength(eave)).toBeCloseTo(GABLE_EAVE_LENGTH_MM, LENGTH_DIGITS)
    expect(
      isSameLineSet(rakes, [
        between([2600, -1300, 2500], [5000, -1300, 3700]),
        between([7400, -1300, 2500], [5000, -1300, 3700]),
      ]),
    ).toBe(true)
    for (const rake of rakes)
      expect(planLength(rake)).toBeCloseTo(GABLE_RAKE_HALF_LENGTH_MM, LENGTH_DIGITS)
  })

  it('lists no valley on the gable, so the two bodies together list exactly two valleys', () => {
    expect(ofKind(gableLines, 'valley')).toEqual([])
    expect([...mainLines, ...gableLines].filter(({ kind }) => kind === 'valley')).toHaveLength(2)
  })
})

describe('joinedRoofLines of a wing roof under a main roof', () => {
  const project = twoStory()
  const wingLines = joinedLinesOf(project, wingRoof().id)

  it('lists the abutment against the main wall in two segments split at the ridge', () => {
    expect(
      isSameLineSet(ofKind(wingLines, 'abutment'), [
        between([2600, 6000, 2500], [5000, 6000, 3700]),
        between([7400, 6000, 2500], [5000, 6000, 3700]),
      ]),
    ).toBe(true)
  })

  it('lists the wing ridge, 4300 long at 3700, and no valley', () => {
    const ridges = ofKind(wingLines, 'ridge')

    expect(isSameLineSet(ridges, [between([5000, 6000, 3700], [5000, 10300, 3700])])).toBe(true)
    expect(ridges).toHaveLength(1)
    for (const ridge of ridges) {
      expect(planLength(ridge)).toBeCloseTo(WING_RIDGE_LENGTH_MM, LENGTH_DIGITS)
    }
    expect(ofKind(wingLines, 'valley')).toEqual([])
  })

  it('gives the main roof, which the wing and the bay pass under, the lines it has alone', () => {
    expectLinesAmongOthersAsAlone(project, MAIN_ID)
  })
})

describe('joinedRoofLines of a bay roof under a main roof', () => {
  const lines = joinedLinesOf(twoStory(), bayRoof().id)

  it('lists the two hips of the bay and no ridge', () => {
    const hips = ofKind(lines, 'hip')

    expect(
      isSameLineSet(hips, [
        between([900, -900, 2700], [1272.792, 0, 3150]),
        between([2100, -900, 2700], [1727.208, 0, 3150]),
      ]),
    ).toBe(true)
    for (const hip of hips) {
      expect(planLength(hip)).toBeCloseTo(BAY_HIP_PLAN_LENGTH_MM, LENGTH_DIGITS)
    }
    expect(ofKind(lines, 'ridge')).toEqual([])
  })
})

describe('joinedRoofLines of a porch roof against a house roof', () => {
  const project = oneStory([mainRoof()], [joinedSamplePorch()])
  const valleys = ofKind(joinedLinesOf(project, MAIN_ID), 'valley')

  it('lists the level concave crease along the house roof as a valley of the earlier body', () => {
    const crease = between([3800, -200, 2600], [6200, -200, 2600])

    expect(hasLine(valleys, crease)).toBe(true)
  })

  it('lists the two creases down to the house eave as valleys too', () => {
    const creases = [
      between([3400, -400, 2500], [3800, -200, 2600]),
      between([6600, -400, 2500], [6200, -200, 2600]),
    ]

    for (const crease of creases) {
      expect(hasLine(valleys, crease)).toBe(true)
    }
    expect(valleys).toHaveLength(3)
  })
})

describe('joinedRoofLines of the two legs of an L-shaped story', () => {
  const project = oneStory([legARoof(), legBRoof()])
  const legALines = joinedLinesOf(project, legARoof().id)
  const legBLines = joinedLinesOf(project, legBRoof().id)

  it('lists the one valley where the second leg meets the first, on the first leg', () => {
    const valleys = ofKind(legALines, 'valley')

    expect(isSameLineSet(valleys, [between([4400, 6400, 2500], [2000, 4000, 3700])])).toBe(true)
    expect(valleys).toHaveLength(1)
    for (const valley of valleys) {
      expect(planLength(valley)).toBeCloseTo(VALLEY_PLAN_LENGTH_MM, LENGTH_DIGITS)
    }
    expect(ofKind(legBLines, 'valley')).toEqual([])
  })

  it('lists the ridge of the first leg and only the visible ridge of the second leg', () => {
    expect(
      isSameLineSet(ofKind(legALines, 'ridge'), [between([3000, 3000, 4200], [7000, 3000, 4200])]),
    ).toBe(true)
    expect(
      isSameLineSet(ofKind(legBLines, 'ridge'), [between([2000, 4000, 3700], [2000, 8000, 3700])]),
    ).toBe(true)
  })

  it('lists the hip of the first leg that ends where the valley starts', () => {
    const hip = between([3000, 3000, 4200], [2000, 4000, 3700])

    expect(hasLine(ofKind(legALines, 'hip'), hip)).toBe(true)
  })

  it('lists each eave of the first leg as one line, though a corner of the second lies on it', () => {
    expect(
      isSameLineSet(ofKind(legALines, 'eave'), [
        between([-400, -400, 2500], [10400, -400, 2500]),
        between([10400, -400, 2500], [10400, 6400, 2500]),
        between([10400, 6400, 2500], [4400, 6400, 2500]),
        between([-400, 6400, 2500], [-400, -400, 2500]),
      ]),
    ).toBe(true)
  })

  it('lists no line on the west plane the legs share, between (2000, 4000) and (0, 6000)', () => {
    const start = { x: 2000, y: 4000 }
    const end = { x: 0, y: 6000 }

    for (const { from, to } of [...legALines, ...legBLines]) {
      expect(distanceToSegment(midpoint(from, to), start, end)).toBeGreaterThan(VERTEX_TOLERANCE_MM)
    }
  })
})

describe('joinedRoofLines of a body with no others', () => {
  it('gives the lines that roofLines gives for a hip roof', () => {
    expectLinesOfAlone(oneStory([mainRoof()]), MAIN_ID)
  })
})
