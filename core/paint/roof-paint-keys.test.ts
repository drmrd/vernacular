import { describe, expect, it } from 'vitest'
import { isRoofPaintKey } from './roof-paint-keys'

describe('isRoofPaintKey', () => {
  it.each([
    'roof-plane:r1',
    'roof-plane:r1:south',
    'roof-plane:r1:south:upper-1',
    'roof-deck:r1',
    'gable-wall:r1:east:outside',
    'roof-trim:r1',
    'roof-gutter:r1',
  ])('recognizes %s as a paint key of roof r1', (key) => {
    expect(isRoofPaintKey(key, 'r1')).toBe(true)
  })

  it.each([
    'roof-plane:r10',
    'roof-plane:r10:south:upper-1',
    'roof-deck:r10',
    'roof-trim:r10',
    'roof-gutter:r10',
    'gable-wall:r10:east:inside',
    'wall-face:r1:left',
  ])('does not recognize %s as a paint key of roof r1', (key) => {
    expect(isRoofPaintKey(key, 'r1')).toBe(false)
  })
})
