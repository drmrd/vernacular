import { describe, expect, it } from 'vitest'
import { elementKey } from '../elements/element-ref'
import { createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import { derivePorchGeometry } from '../porch/porch-geometry'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import { porchRoofNode } from './porch-roof-node'
import { PORCH_NODE_PREFIX, porchSceneNode, type PorchNodeContext } from './porch-scene-node'

const FLOOR_ID = 'floor-1'
const BEAM_TOP = 2700
const RAILING_TOP = 450
const DECK_TOP = -450
const TALL_RAILING_HEIGHT = 5000

const context: PorchNodeContext = {
  floor: createFloor('Ground', {
    id: FLOOR_ID,
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
}

function roofless(): Porch {
  const porch = samplePorch()
  delete porch.roof
  return porch
}

function rooflessWithoutSupports(): Porch {
  const porch = roofless()
  delete porch.supports
  return porch
}

function rooflessWithoutSupportsOrRailing(): Porch {
  const porch = rooflessWithoutSupports()
  delete porch.railing
  return porch
}

function withoutAttachedEdge(): Porch {
  const porch = roofless()
  return { ...porch, outline: porch.outline.map((edge) => ({ ...edge, kind: 'open' as const })) }
}

function withOutline(outline: Porch['outline']): Porch {
  return { ...roofless(), outline }
}

describe('the scene node of a porch', () => {
  it('identifies the porch, its element, and its floor', () => {
    const node = porchSceneNode(roofless(), context)

    expect(PORCH_NODE_PREFIX).toBe('porch:')
    expect(node.id).toBe('porch:porch-sample')
    expect(node.kind).toBe('porch')
    expect(node.element).toEqual({ kind: 'porch', id: 'porch-sample' })
    expect(node.floorId).toBe(FLOOR_ID)
    expect(elementKey(node.element)).toBe(node.id)
  })

  it('carries the derived geometry of the porch unchanged', () => {
    const porch = roofless()

    const node = porchSceneNode(porch, context)

    const geometry = derivePorchGeometry(porch, context)
    expect(node).toMatchObject(geometry)
    expect(node.flights).toHaveLength(1)
    expect(node.columns.length).toBeGreaterThan(0)
  })

  it('references the floor, the ceiling, and the six parts of the porch for paint', () => {
    const { surfaces } = porchSceneNode(roofless(), context)

    const porchId = 'porch-sample'
    expect(surfaces).toEqual({
      floor: { kind: 'porch-floor', porchId },
      ceiling: { kind: 'porch-ceiling', porchId },
      columns: { kind: 'porch-part', porchId, part: 'columns' },
      piers: { kind: 'porch-part', porchId, part: 'piers' },
      steps: { kind: 'porch-part', porchId, part: 'steps' },
      railing: { kind: 'porch-part', porchId, part: 'railing' },
      trim: { kind: 'porch-part', porchId, part: 'trim' },
      base: { kind: 'porch-part', porchId, part: 'base' },
    })
  })

  it('turns its axis to the direction of the attached edge', () => {
    const node = porchSceneNode(roofless(), context)

    expect(node.axis.x).toBeCloseTo(-1)
    expect(node.axis.y).toBeCloseTo(0)
  })

  it('turns its axis to the first edge when no edge is attached', () => {
    const node = porchSceneNode(withoutAttachedEdge(), context)

    expect(node.axis.x).toBeCloseTo(1)
    expect(node.axis.y).toBeCloseTo(0)
  })

  it('keeps the unit axis along x when the outline is empty', () => {
    const node = porchSceneNode(withOutline([]), context)

    expect(node.axis).toEqual({ x: 1, y: 0 })
  })

  it('keeps a finite unit axis along x when the chosen edge has zero length', () => {
    const coincident = roofless()
      .outline.slice(0, 1)
      .flatMap((first) => [
        { ...first, kind: 'open' as const },
        { ...first, kind: 'open' as const, id: 'repeat' },
      ])
    const node = porchSceneNode(withOutline(coincident), context)

    expect(node.axis).toEqual({ x: 1, y: 0 })
    expect(Number.isFinite(node.axis.x)).toBe(true)
    expect(Number.isFinite(node.axis.y)).toBe(true)
  })

  it('copies the name of a named porch', () => {
    const node = porchSceneNode({ ...roofless(), name: 'Front porch' }, context)

    expect(node.name).toBe('Front porch')
  })

  it('has no name key when the porch has no name', () => {
    const node = porchSceneNode(roofless(), context)

    expect('name' in node).toBe(false)
  })

  it('reaches the beam tops when the porch has supports', () => {
    expect(porchSceneNode(roofless(), context).top).toBe(BEAM_TOP)
  })

  it('reaches the railing top when the porch has no supports', () => {
    expect(porchSceneNode(rooflessWithoutSupports(), context).top).toBe(RAILING_TOP)
  })

  it('reaches the deck top when the porch has no supports and no railing', () => {
    expect(porchSceneNode(rooflessWithoutSupportsOrRailing(), context).top).toBe(DECK_TOP)
  })

  it('carries the roof node of a roofed porch', () => {
    const porch = samplePorch()

    const node = porchSceneNode(porch, context)

    expect(node.roof).toEqual(porchRoofNode(porch, context.floor))
    expect(node.roof?.planes.length).toBeGreaterThan(0)
  })

  it('has no roof key when the porch has no roof', () => {
    const node = porchSceneNode(roofless(), context)

    expect('roof' in node).toBe(false)
  })

  it('reaches the top of the roof when the roof is higher than the other parts', () => {
    const porch = samplePorch()
    const roofTop = porchRoofNode(porch, context.floor)?.top ?? Number.NaN
    const partsTop = porchSceneNode(roofless(), context).top

    const node = porchSceneNode(porch, context)

    expect(roofTop).toBeGreaterThan(partsTop)
    expect(node.top).toBe(roofTop)
  })

  it('reaches the railing top when the railing stands above the roof', () => {
    const porch = samplePorch()
    const tall = { ...porch, railing: { ...porch.railing, height: TALL_RAILING_HEIGHT } }
    const railingTop = DECK_TOP + TALL_RAILING_HEIGHT
    const roofTop = porchRoofNode(tall, context.floor)?.top ?? Number.NaN

    const node = porchSceneNode(tall, context)

    expect(roofTop).toBeLessThan(railingTop)
    expect(node.top).toBe(railingTop)
  })

  it('has no roof key when the porch breaks a rule', () => {
    const porch = samplePorch()
    const broken = { ...porch, railing: { ...porch.railing, height: 0 } }

    const node = porchSceneNode(broken, context)

    expect('roof' in node).toBe(false)
  })
})
