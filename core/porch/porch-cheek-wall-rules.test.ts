import { describe, expect, it } from 'vitest'
import { setPorchSteps } from '../commands/handlers/porch-commands'
import {
  GROUND_FLOOR_ID,
  porchDispatcher,
  projectWithPorches,
  refusalOf,
} from '../commands/handlers/porch-commands-test-support'
import type { Porch, PorchCheekWalls, PorchSteps } from '../model/porch'
import { checkedPorch, porchRuleRefusal } from './porch-rules'
import { SAMPLE_STEPS_WIDTH_MM, sampleFlight, samplePorch } from './porch-samples-test-support'

const HEIGHT_RULE = 'The cheek wall height must be 0 or more'
const THICKNESS_RULE = 'The cheek wall thickness must be above 0'
const SOUND_WALLS: PorchCheekWalls = { top: 'sloped', height: 200, thickness: 200 }

type WallSizes = Partial<Pick<PorchCheekWalls, 'height' | 'thickness'>>

/** A flight on the sample porch's south side, its sound cheek walls given these sizes. */
function walledFlight(sizes: WallSizes, material?: string): PorchSteps {
  return {
    ...sampleFlight('front-steps', 'south', 3000),
    ...(material === undefined ? {} : { material }),
    cheekWalls: { ...SOUND_WALLS, ...sizes },
  }
}

function porchWithWalls(sizes: WallSizes, material?: string): Porch {
  return samplePorch({ steps: [walledFlight(sizes, material)] })
}

function expectRefusal(porch: Porch, sentence: string): void {
  expect(porchRuleRefusal(porch)).toBe(sentence)
  expect(() => checkedPorch(porch)).toThrow(sentence)
}

describe('the sizes of cheek walls that the porch rules accept', () => {
  it.each<[string, WallSizes]>([
    ['a height of 0', { height: 0 }],
    ['a thickness of 1 mm', { thickness: 1 }],
    ['a thickness of more than half the flight', { thickness: SAMPLE_STEPS_WIDTH_MM / 2 + 100 }],
  ])('accept %s', (_what, sizes) => {
    const porch = porchWithWalls(sizes)

    expect(checkedPorch(porch)).toEqual(porch)
  })
})

describe('the sizes of cheek walls that the porch rules refuse', () => {
  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('refuse a height of %s', (height) => {
    expectRefusal(porchWithWalls({ height }), HEIGHT_RULE)
  })

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
    'refuse a thickness of %s',
    (thickness) => {
      expectRefusal(porchWithWalls({ thickness }), THICKNESS_RULE)
    },
  )

  it.each([undefined, 'wood', 'masonry', 'stone'])(
    'refuse either size on a flight whose material is %s',
    (material) => {
      expectRefusal(porchWithWalls({ height: -1 }, material), HEIGHT_RULE)
      expectRefusal(porchWithWalls({ thickness: 0 }, material), THICKNESS_RULE)
    },
  )
})

describe('setting the steps of a porch with cheek walls of no thickness', () => {
  it('is refused under the thickness rule and changes nothing', () => {
    const porch = samplePorch()
    const project = projectWithPorches({ ground: [porch] })
    const before = structuredClone(project)
    const dispatcher = porchDispatcher(project)
    const steps = [walledFlight({ thickness: 0 })]

    const rejection = refusalOf(dispatcher, setPorchSteps(GROUND_FLOOR_ID, porch.id, steps))

    expect(rejection.rule).toBe('porch/cheek-wall-thickness')
    expect(rejection.message).toBe(THICKNESS_RULE)
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })
})
