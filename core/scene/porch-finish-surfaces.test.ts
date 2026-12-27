import { describe, expect, it } from 'vitest'
import { isPorchSceneNode, porchFinishSurfaces, surfaceKey, type PorchSurfaceRef } from '../index'
import { createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import type { RoofProfile } from '../model/roof'
import {
  PORCH_GUTTER,
  withPorchGutters,
  withStoredValues,
} from '../porch/porch-gutter-samples-test-support'
import { entryBayPorch, wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import {
  SAMPLE_PORCH_CONTEXT,
  SAMPLE_PORCH_LENGTH_MM,
  clockwiseForm,
  porchWithoutRailing,
  porchWithoutRoof,
  porchWithGable,
  porchWithoutSupports,
  sampleFlight,
  samplePorch,
  stoop,
} from '../porch/porch-samples-test-support'
import { porchRoofNode } from './porch-roof-node'
import { porchSceneNode, type PorchSceneNode } from './porch-scene-node'

const GRADE_AT_DECK_MM = -450
const STEEP_PITCH = 3
const OVERHANG_MM = 60
const UPPER_PROFILE: RoofProfile = { breaks: [{ height: 450, pitchAbove: 0.25 }] }
const FLAT_TOP_PROFILE: RoofProfile = { breaks: [{ height: 600, pitchAbove: 0 }] }

const DECK = 'porch-floor:porch-sample'
const BASE = 'porch-part:porch-sample:base'
const STEPS = 'porch-part:porch-sample:steps'
const COLUMNS = 'porch-part:porch-sample:columns'
const PIERS = 'porch-part:porch-sample:piers'
const RAILING = 'porch-part:porch-sample:railing'
const TRIM = 'porch-part:porch-sample:trim'
const CEILING = 'porch-ceiling:porch-sample'
const ROOF = 'porch-roof:porch-sample'
const EVERY_PART = [DECK, BASE, STEPS, COLUMNS, PIERS, RAILING, TRIM, CEILING, ROOF]
const LOWER_PLANES = [`${ROOF}:south`, `${ROOF}:east`, `${ROOF}:west`]

const floor = createFloor('Ground', { id: 'floor-1', ...SAMPLE_PORCH_CONTEXT.floor })

function nodeOf(porch: Porch, gradeElevation = SAMPLE_PORCH_CONTEXT.gradeElevation) {
  return porchSceneNode(porch, { floor, gradeElevation })
}

/** Says of the surfaces with these keys, and of no other, that they have a finish of their own. */
function finishOn(...keys: string[]) {
  return (surface: PorchSurfaceRef) => keys.includes(surfaceKey(surface))
}

function keysOf(porch: Porch, node: PorchSceneNode = nodeOf(porch), hasFinish = finishOn()) {
  const { parts, roofParts } = porchFinishSurfaces(porch, node, hasFinish)
  return { parts: parts.map(surfaceKey), roofParts: roofParts.map(surfaceKey) }
}

function withPlanesReversed(node: PorchSceneNode): PorchSceneNode {
  const roof = node.roof!
  return { ...node, roof: { ...roof, planes: [...roof.planes].reverse() } }
}

function partsWithout(...dropped: string[]): string[] {
  return EVERY_PART.filter((key) => !dropped.includes(key))
}

function profiledPorch(profile: RoofProfile): Porch {
  return samplePorch({ roof: { pitch: STEEP_PITCH, overhang: OVERHANG_MM, profile } })
}

describe('the parts of a porch that can take a finish', () => {
  it('are listed from the deck up to the whole roof', () => {
    expect(keysOf(samplePorch()).parts).toStrictEqual(EVERY_PART)
  })

  it('leave out the columns and the piers of a porch with no supports', () => {
    expect(keysOf(porchWithoutSupports()).parts).toStrictEqual(partsWithout(COLUMNS, PIERS))
  })

  it('leave out the railing of a porch with no railing', () => {
    expect(keysOf(porchWithoutRailing()).parts).toStrictEqual(partsWithout(RAILING))
  })

  it('leave out the railing where the steps take the whole open side', () => {
    const outline = samplePorch().outline.map((edge) =>
      edge.id === 'south' ? edge : { ...edge, kind: 'attached' as const },
    )
    const flight = sampleFlight('front-steps', 'south', SAMPLE_PORCH_LENGTH_MM / 2)
    const porch = samplePorch({ outline, steps: [{ ...flight, width: SAMPLE_PORCH_LENGTH_MM }] })

    expect(keysOf(porch).parts).toStrictEqual(partsWithout(RAILING))
  })

  it('leave out the ceiling and the roof of a porch with no roof, which has no roof parts', () => {
    expect(keysOf(porchWithoutRoof())).toStrictEqual({
      parts: partsWithout(CEILING, ROOF),
      roofParts: [],
    })
  })

  it('leave out the steps of a porch with no flight', () => {
    expect(keysOf(samplePorch({ steps: [] })).parts).toStrictEqual(partsWithout(STEPS))
  })

  it('leave out the steps of a flight with no tread because the grade is at the deck', () => {
    const porch = samplePorch()

    const keys = keysOf(porch, nodeOf(porch, GRADE_AT_DECK_MM))

    expect(keys.parts).toStrictEqual(partsWithout(STEPS, PIERS))
  })

  it('are none for a porch that breaks a rule and so draws nothing', () => {
    const porch = samplePorch()
    const broken = { ...porch, railing: { ...porch.railing, height: 0 } }

    expect(keysOf(broken)).toStrictEqual({ parts: [], roofParts: [] })
  })
})

describe('the trim among the parts of a porch', () => {
  const stoopWithTrim = [DECK, BASE, STEPS, TRIM]
  const stoopWithoutTrim = [DECK, BASE, STEPS]

  function partsWithFinishOn(porch: Porch, ...keys: string[]) {
    return keysOf(porch, nodeOf(porch), finishOn(...keys)).parts
  }

  /** A porch on no supports whose roof has no overhang, so it has no eaves to trim. */
  function porchWithARoofAndNoEaves(deckMaterial: string): Porch {
    return { ...porchWithoutSupports(), deckMaterial, roof: { pitch: 0.25, overhang: 0 } }
  }

  it('is listed for a wood stoop, whose base draws it', () => {
    expect(keysOf(stoop()).parts).toStrictEqual(stoopWithTrim)
  })

  it.each([
    ['its base', [BASE]],
    ['its base and its trim', [BASE, TRIM]],
  ])('is not listed for a wood stoop with a finish on %s', (_on, painted) => {
    expect(partsWithFinishOn(stoop(), ...painted)).toStrictEqual(stoopWithoutTrim)
  })

  it.each([
    ['its trim', TRIM],
    ['its deck', DECK],
  ])('stays listed for a wood stoop with a finish on %s and none on its base', (_on, painted) => {
    expect(partsWithFinishOn(stoop(), painted)).toStrictEqual(stoopWithTrim)
  })

  it.each(['masonry', 'stone'])('is not listed for a %s stoop', (deckMaterial) => {
    expect(keysOf({ ...stoop(), deckMaterial }).parts).toStrictEqual(stoopWithoutTrim)
  })

  it('is listed for a masonry porch with no roof, whose supports carry beams', () => {
    const porch: Porch = { ...porchWithoutRoof(), deckMaterial: 'masonry' }

    expect(keysOf(porch).parts).toStrictEqual(partsWithout(CEILING, ROOF))
  })

  it('is listed for a masonry porch with a roof and no supports', () => {
    const porch: Porch = { ...porchWithoutSupports(), deckMaterial: 'masonry' }

    expect(keysOf(porch).parts).toStrictEqual(partsWithout(COLUMNS, PIERS))
  })

  it('stays listed for a porch with beams and a roof whose base has a finish', () => {
    expect(partsWithFinishOn(samplePorch(), BASE)).toStrictEqual(EVERY_PART)
  })

  it('is not listed for a masonry porch whose roof has no eaves or gables', () => {
    const porch = porchWithARoofAndNoEaves('masonry')

    expect(keysOf(porch).parts).toStrictEqual(partsWithout(COLUMNS, PIERS, TRIM))
  })

  it('is not listed for a wood porch with such a roof and a finish on its base', () => {
    const porch = porchWithARoofAndNoEaves('wood')

    expect(partsWithFinishOn(porch, BASE)).toStrictEqual(partsWithout(COLUMNS, PIERS, TRIM))
  })

  it('stays listed for a wood porch with such a roof and no finish on its base', () => {
    const porch = porchWithARoofAndNoEaves('wood')

    expect(keysOf(porch).parts).toStrictEqual(partsWithout(COLUMNS, PIERS))
  })

  it('is listed for a masonry porch whose roof has no eaves but has a gable', () => {
    const porch = porchWithGable(porchWithARoofAndNoEaves('masonry'), 'east')

    expect(keysOf(porch).parts).toStrictEqual(partsWithout(COLUMNS, PIERS))
  })
})

describe('the gutter lining among the parts of a porch', () => {
  const gutteredOn = (porch: Porch, edgeId: string) =>
    withPorchGutters(porch, { [edgeId]: PORCH_GUTTER })
  const onTheAttachedEdge = withStoredValues(samplePorch(), ['north'], {
    roofEdge: 'eave',
    gutter: PORCH_GUTTER,
  })

  const withNoOverhang = samplePorch({ roof: { ...samplePorch().roof!, overhang: 0 } })

  it('is listed last with a gutter on an eave, and is none of the roof parts', () => {
    expect(keysOf(gutteredOn(samplePorch(), 'south'))).toStrictEqual({
      parts: [...EVERY_PART, 'porch-gutter:porch-sample'],
      roofParts: [ROOF, ...LOWER_PLANES],
    })
  })

  it.each([
    ['with no gutter', samplePorch()],
    ['whose eave gutter has no overhang to sit in', gutteredOn(withNoOverhang, 'south')],
    ['with a gutter on a gable edge', porchWithGable(gutteredOn(samplePorch(), 'south'), 'south')],
    ['with a gutter on an attached edge stored as an eave', onTheAttachedEdge],
    ['with a gutter on a later edge of a side alone', gutteredOn(entryBayPorch(), 'front-east')],
  ])('is not listed for a porch %s', (_with, porch) => {
    expect(keysOf(porch).parts.at(-1)).toBe(`porch-roof:${porch.id}`)
  })

  it('is not listed for a guttered porch whose roof is off', () => {
    const porch = gutteredOn(porchWithoutRoof(), 'south')

    expect(keysOf(porch).parts).toStrictEqual(partsWithout(CEILING, ROOF))
  })
})

describe('the roof parts of a porch', () => {
  it('are the whole roof and then each plane in outline order', () => {
    expect(keysOf(samplePorch()).roofParts).toStrictEqual([ROOF, ...LOWER_PLANES])
  })

  it('are the same, as are the other parts, for a porch stored clockwise', () => {
    expect(keysOf(clockwiseForm(samplePorch()))).toStrictEqual({
      parts: EVERY_PART,
      roofParts: [ROOF, ...LOWER_PLANES],
    })
  })

  it('list the upper planes after the lower planes, each in outline order', () => {
    const porch = profiledPorch(UPPER_PROFILE)
    const upperPlanes = LOWER_PLANES.map((key) => `${key}:upper-1`)
    const expected = [ROOF, ...LOWER_PLANES, ...upperPlanes]

    expect(keysOf(porch).roofParts).toStrictEqual(expected)
    expect(keysOf(porch, withPlanesReversed(nodeOf(porch))).roofParts).toStrictEqual(expected)
  })

  it('list the roof deck of a roof with a flat top last', () => {
    const porch = profiledPorch(FLAT_TOP_PROFILE)
    const expected = [ROOF, ...LOWER_PLANES, 'porch-roof-deck:porch-sample']

    expect(keysOf(porch).roofParts).toStrictEqual(expected)
    expect(keysOf(porch, withPlanesReversed(nodeOf(porch))).roofParts).toStrictEqual(expected)
  })

  it('follow the outline of a wrap-around porch and list a plane in several pieces once', () => {
    const whole = 'porch-roof:porch-wrap-around'

    expect(keysOf(wrapAroundPorch()).roofParts).toStrictEqual([
      whole,
      `${whole}:south`,
      `${whole}:east-end`,
      `${whole}:north-end`,
      `${whole}:west`,
    ])
  })

  it('follow the outline around a projecting entry bay', () => {
    const whole = 'porch-roof:porch-entry-bay'
    const sides = ['front-west', 'bay-west', 'bay-front', 'bay-east', 'east-end', 'west-end']

    expect(keysOf(entryBayPorch()).roofParts).toStrictEqual([
      whole,
      ...sides.map((side) => `${whole}:${side}`),
    ])
  })
})

describe('isPorchSceneNode', () => {
  it('is true for the node of a porch', () => {
    expect(isPorchSceneNode(nodeOf(samplePorch()))).toBe(true)
  })

  it('is false for a roof node', () => {
    expect(isPorchSceneNode(porchRoofNode(samplePorch(), floor)!)).toBe(false)
  })
})
