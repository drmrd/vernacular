import { describe, expect, it } from 'vitest'
import { isPorchPaintKey } from './porch-paint-keys'

describe('isPorchPaintKey', () => {
  it.each([
    'porch-floor:p1',
    'porch-ceiling:p1',
    'porch-roof:p1',
    'porch-roof:p1:south',
    'porch-part:p1:railing',
  ])('recognizes %s as a paint key of porch p1', (key) => {
    expect(isPorchPaintKey(key, 'p1')).toBe(true)
  })

  it.each(['porch-roof:p10', 'porch-part:p10:trim', 'roof-plane:p1', 'chimney:p1'])(
    'does not recognize %s as a paint key of porch p1',
    (key) => {
      expect(isPorchPaintKey(key, 'p1')).toBe(false)
    },
  )
})
