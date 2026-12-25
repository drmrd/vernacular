import { describe, expect, it } from 'vitest'
import { checkBaySize } from '../../bay/bay-rules'
import { SAMPLE_GLAZING, SAMPLE_WINDOW, sampleBay, sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay, BayFacetWindow } from '../../model/bay'
import { createWall } from '../../model/factories'
import type { Project } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { addBay, moveBay, setBay, setBayFacetWindows } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

const FRONT = 1

function expectRefused(project: Project, command: ProjectCommand, cause: RegExp): void {
  const before = structuredClone(project)

  const rejection = refusalOf(bayDispatcher(project), command)

  expect(rejection.rule).toMatch(/^bay\//)
  expectMessage(rejection, cause)
  expect(project).toEqual(before)
}

/** Values of a bay that no bay can have, each with a word that the refusal must say. */
const VALUES_OUT_OF_RANGE: [Partial<Bay>, RegExp][] = [
  [{ width: NaN }, /wide|width/i],
  [{ width: Infinity }, /wide|width|wall/i],
  [{ depth: NaN }, /deep|depth/i],
  [{ depth: Infinity }, /deep|depth/i],
  [{ endDepth: NaN }, /deep|depth/i],
  [{ endDepth: Infinity }, /deep|depth/i],
  [{ wallThickness: -50 }, /thick/i],
  [{ wallThickness: 0 }, /thick/i],
  [{ wallThickness: NaN }, /thick/i],
  [{ wallThickness: Infinity }, /thick/i],
  [{ headHeight: -1 }, /head/i],
  [{ headHeight: 0 }, /head/i],
  [{ headHeight: NaN }, /head/i],
  [{ headHeight: Infinity }, /head/i],
  [{ segments: 2.5 }, /whole number/i],
  [{ segments: NaN }, /whole number/i],
  [{ glazing: { ...SAMPLE_GLAZING, height: -5 } }, /window.*(high|height)/i],
  [{ glazing: { ...SAMPLE_GLAZING, height: 0 } }, /window.*(high|height)/i],
  [{ glazing: { ...SAMPLE_GLAZING, height: Infinity } }, /window.*(high|height)/i],
  [{ glazing: { ...SAMPLE_GLAZING, sillHeight: -1 } }, /sill/i],
  [{ glazing: { ...SAMPLE_GLAZING, sillHeight: NaN } }, /sill/i],
  [{ glazing: { ...SAMPLE_GLAZING, jamb: -400 } }, /jamb/i],
  [{ glazing: { ...SAMPLE_GLAZING, jamb: NaN } }, /jamb/i],
  [{ glazing: { ...SAMPLE_GLAZING, jamb: Infinity } }, /jamb/i],
]

describe.each(VALUES_OUT_OF_RANGE)('a bay with %o', (values, cause) => {
  it('is refused as a change of a bay, with a message that names the value', () => {
    const project = projectWithBays({ ground: [sampleBoxBay()] })

    expectRefused(project, setBay(GROUND_FLOOR_ID, 'bay-1', values), cause)
  })

  it('is refused as a new bay, with a message that names the value', () => {
    // With no window on a facet, only the value itself can be at fault.
    const bay = sampleBoxBay({ facets: [], ...values })

    expectRefused(projectWithBays(), addBay(GROUND_FLOOR_ID, bay), cause)
  })
})

/** Values of a facet window that no window can have. */
const WINDOW_VALUES_OUT_OF_RANGE: [Partial<BayFacetWindow>, RegExp][] = [
  [{ height: -3 }, /window.*(high|height)/i],
  [{ height: 0 }, /window.*(high|height)/i],
  [{ height: NaN }, /window.*(high|height)/i],
  [{ height: Infinity }, /window.*(high|height)/i],
  [{ sillHeight: -1 }, /sill/i],
  [{ sillHeight: NaN }, /sill/i],
  [{ sillHeight: Infinity }, /sill/i],
  [{ width: NaN }, /window/i],
  [{ width: Infinity }, /window/i],
  [{ width: 500, offset: NaN }, /window/i],
  [{ width: 500, offset: Infinity }, /window/i],
]

describe.each(WINDOW_VALUES_OUT_OF_RANGE)('a window on a facet with %o', (values, cause) => {
  const window = { ...SAMPLE_WINDOW, ...values }

  it('is refused as a change of the windows, with a message that names the value', () => {
    const project = projectWithBays({ ground: [sampleBay()] })
    const command = setBayFacetWindows(GROUND_FLOOR_ID, 'bay-1', [{ facet: FRONT, window }])

    expectRefused(project, command, cause)
  })

  it('is refused on a new bay, with a message that names the value', () => {
    const bay = sampleBay({ facets: [{}, { window }, {}] })

    expectRefused(projectWithBays(), addBay(GROUND_FLOOR_ID, bay), cause)
  })
})

describe('the position of a bay', () => {
  it.each([NaN, Infinity])('is refused at %d', (position) => {
    const project = projectWithBays({ ground: [sampleBay()] })

    expectRefused(project, moveBay(GROUND_FLOOR_ID, 'bay-1', position), /wall/i)
  })
})

describe('the values at the end of their range', () => {
  it('let a window reach the floor and fill its facet from end to end', () => {
    const project = projectWithBays({ ground: [sampleBay()] })
    const glazing = { ...SAMPLE_GLAZING, sillHeight: 0, jamb: 0 }

    bayDispatcher(project).dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', { glazing }))

    expect(groundBays(project)?.[0]?.glazing).toEqual(glazing)
  })

  it('let a facet window reach the floor', () => {
    const project = projectWithBays({ ground: [sampleBay()] })
    const window = { ...SAMPLE_WINDOW, sillHeight: 0 }

    bayDispatcher(project).dispatch(
      setBayFacetWindows(GROUND_FLOOR_ID, 'bay-1', [{ facet: FRONT, window }]),
    )

    expect(groundBays(project)?.[0]?.facets?.[FRONT]?.window).toEqual(window)
  })

  it('let a bay have thin walls, a low head, and a whole number of segments', () => {
    const project = projectWithBays({ ground: [sampleBay()] })
    const values = { wallThickness: 1, headHeight: 1, segments: 5 }

    bayDispatcher(project).dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', values))

    expect(groundBays(project)?.[0]).toMatchObject(values)
  })
})

describe('a bay with valid values', () => {
  it('goes on from the value rules to the size rules, which refuse a bay that is too narrow', () => {
    // Each value is finite and in range, so only the width of 500 (the least is 600) can refuse it.
    const bay = sampleBoxBay({
      facets: [],
      width: 500,
      wallThickness: 100,
      headHeight: 2200,
      glazing: { ...SAMPLE_GLAZING, sillHeight: 0, jamb: 0 },
    })

    expectRefused(projectWithBays(), addBay(GROUND_FLOOR_ID, bay), /at least 600 mm wide/)
  })
})

describe('the size check of a bay on its wall', () => {
  const wall = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 })

  it.each<Partial<Bay>>([{ depth: NaN }, { wallThickness: 0 }, { wallThickness: NaN }])(
    'tells that a bay with %o has a value that no facet can have',
    (values) => {
      expect(checkBaySize(sampleBay(values), wall)).toEqual(expect.any(String))
    },
  )

  it.each<Partial<Bay>>([{ headHeight: NaN }, { segments: 2.5 }, { headHeight: 0 }])(
    'finds no fault in a bay with %o, which shapes no facet',
    (values) => {
      expect(checkBaySize(sampleBay(values), wall)).toBeUndefined()
    },
  )
})
