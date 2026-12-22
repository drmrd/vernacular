import { describe, expect, it } from 'vitest'

import { placementTakesPointer } from './scene-placement-gate'

describe('placementTakesPointer', () => {
  it('takes the pointer while a placement is held, the camera walks, and the pointer is captured', () => {
    expect(placementTakesPointer({ held: true, mode: 'walk', locked: true })).toBe(true)
  })

  it('leaves the pointer alone in walk mode with a placement held while the pointer is free', () => {
    expect(placementTakesPointer({ held: true, mode: 'walk', locked: false })).toBe(false)
  })

  it('leaves the pointer to the orbit camera, which aims and places nothing in the 3D pane', () => {
    expect(placementTakesPointer({ held: true, mode: 'orbit', locked: true })).toBe(false)
  })

  it('leaves the pointer alone in walk mode while no placement is held', () => {
    expect(placementTakesPointer({ held: false, mode: 'walk', locked: true })).toBe(false)
  })

  it('leaves the pointer alone in orbit mode while no placement is held', () => {
    expect(placementTakesPointer({ held: false, mode: 'orbit', locked: true })).toBe(false)
  })
})
