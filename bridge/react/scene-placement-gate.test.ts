import { describe, expect, it } from 'vitest'

import { placementTakesPointer } from './scene-placement-gate'

describe('placementTakesPointer', () => {
  it('takes the pointer while a placement is held and the camera walks', () => {
    expect(placementTakesPointer({ held: true, mode: 'walk' })).toBe(true)
  })

  it('leaves the pointer to the orbit camera, which aims and places nothing in the 3D pane', () => {
    expect(placementTakesPointer({ held: true, mode: 'orbit' })).toBe(false)
  })

  it('leaves the pointer alone in walk mode while no placement is held', () => {
    expect(placementTakesPointer({ held: false, mode: 'walk' })).toBe(false)
  })

  it('leaves the pointer alone in orbit mode while no placement is held', () => {
    expect(placementTakesPointer({ held: false, mode: 'orbit' })).toBe(false)
  })
})
