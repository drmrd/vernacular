import { describe, expect, it } from 'vitest'
import { porchFlightSurface, surfaceKey, surfaceKeyOwnerId } from '../index'
import { porchPartSurface } from '../scene/porch-node-id'
import { isPorchPaintKey } from './porch-paint-keys'

describe('the paint surface of one flight of porch steps', () => {
  it('names its porch, the steps, and the flight', () => {
    expect(porchFlightSurface('p', 's1')).toStrictEqual({
      kind: 'porch-part',
      porchId: 'p',
      part: 'steps',
      stepsId: 's1',
    })
  })

  it('is keyed under the key of the steps by the id of the flight', () => {
    expect(surfaceKey(porchFlightSurface('p', 's1'))).toBe('porch-part:p:steps:s1')
  })

  it('leaves the key of the whole steps as it was', () => {
    expect(surfaceKey(porchPartSurface('p', 'steps'))).toBe('porch-part:p:steps')
  })

  it('belongs to its porch', () => {
    const key = surfaceKey(porchFlightSurface('p', 's1'))

    expect(surfaceKeyOwnerId(key)).toBe('p')
    expect(isPorchPaintKey(key, 'p')).toBe(true)
  })
})
