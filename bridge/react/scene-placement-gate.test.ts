import { describe, expect, it } from 'vitest'

import { placementHintMode, placementTakesPointer } from './scene-placement-gate'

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

describe('placementHintMode', () => {
  it('says a click places while a placement is held and the captured camera walks', () => {
    expect(placementHintMode({ held: true, mode: 'walk', locked: true })).toBe('placing')
  })

  it('says a click aims while a placement is held in walk mode with the pointer free', () => {
    expect(placementHintMode({ held: true, mode: 'walk', locked: false })).toBe('capturing')
  })

  it.each([true, false])(
    'keeps the walk hint while no placement is held, with the capture at %s',
    (locked) => {
      expect(placementHintMode({ held: false, mode: 'walk', locked })).toBe('walk')
    },
  )

  it.each([true, false])(
    'keeps the orbit hint with a placement held, with the capture at %s',
    (locked) => {
      expect(placementHintMode({ held: true, mode: 'orbit', locked })).toBe('orbit')
    },
  )
})
