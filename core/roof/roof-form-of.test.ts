import { describe, expect, it } from 'vitest'
import { roofFormOf } from '../index'
import { pentagon, triangle, withKinds } from './roof-form-test-support'
import { GABLE_KINDS, HIP_KINDS, SHED_KINDS, sampleRoof } from './roof-samples-test-support'

describe('roofFormOf', () => {
  it('reads the hip, gable, and shed samples as their forms', () => {
    expect(roofFormOf(sampleRoof(HIP_KINDS).outline)).toBe('hip')
    expect(roofFormOf(sampleRoof(GABLE_KINDS).outline)).toBe('gable')
    expect(roofFormOf(sampleRoof(SHED_KINDS).outline)).toBe('shed')
  })

  it('reads a gable whose eaves are the other pair of edges as a gable', () => {
    const outline = sampleRoof({
      south: 'gable',
      east: 'eave',
      north: 'gable',
      west: 'eave',
    }).outline

    expect(roofFormOf(outline)).toBe('gable')
  })

  it('reads two adjacent gables and two eaves as mixed', () => {
    const outline = sampleRoof({
      south: 'gable',
      east: 'gable',
      north: 'eave',
      west: 'eave',
    }).outline

    expect(roofFormOf(outline)).toBe('mixed')
  })

  it('reads three eaves and one abutting edge, the porch roof, as a hip', () => {
    const outline = sampleRoof({ north: 'abutting' }).outline

    expect(roofFormOf(outline)).toBe('hip')
  })

  it('reads one eave, two gables, and one abutting edge, the lean-to, as a shed', () => {
    const outline = sampleRoof({ east: 'gable', north: 'abutting', west: 'gable' }).outline

    expect(roofFormOf(outline)).toBe('shed')
  })

  it('reads two opposite eaves with a gable and an abutting edge as a gable', () => {
    const outline = sampleRoof({ south: 'gable', north: 'abutting' }).outline

    expect(roofFormOf(outline)).toBe('gable')
  })

  it('reads two eaves beside two abutting edges as a hip', () => {
    const outline = sampleRoof({ north: 'abutting', west: 'abutting' }).outline

    expect(roofFormOf(outline)).toBe('hip')
  })

  it('reads two opposite eaves between two abutting edges as a gable', () => {
    const outline = sampleRoof({ south: 'abutting', north: 'abutting' }).outline

    expect(roofFormOf(outline)).toBe('gable')
  })

  it('reads three eaves and one gable as mixed', () => {
    const outline = sampleRoof({ east: 'gable' }).outline

    expect(roofFormOf(outline)).toBe('mixed')
  })

  it('reads an outline with no eave as mixed', () => {
    const outline = sampleRoof({
      south: 'gable',
      east: 'abutting',
      north: 'gable',
      west: 'abutting',
    }).outline

    expect(roofFormOf(outline)).toBe('mixed')
  })

  it('reads a five-edge outline with eaves on the first and third edges as mixed', () => {
    const outline = withKinds(pentagon(), { b: 'gable', d: 'gable', e: 'gable' })

    expect(roofFormOf(outline)).toBe('mixed')
  })

  it('reads an outline whose every edge abuts as mixed', () => {
    const outline = sampleRoof({
      south: 'abutting',
      east: 'abutting',
      north: 'abutting',
      west: 'abutting',
    }).outline

    expect(roofFormOf(outline)).toBe('mixed')
  })

  it('reads a triangle of eaves as a hip', () => {
    expect(roofFormOf(triangle())).toBe('hip')
  })
})
