import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { lShapedWalls } from '../roof/roof-tool-test-support'
import {
  NOTCH_WEST_HANDLE,
  notchPorch,
  sortedCorners,
  WING_FACE_X_MM,
} from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

describe('a drag of a porch handle that ends on a wall face of the house', () => {
  it('is accepted when the porch only touches the face', () => {
    const mounted = mountSelectedPorch(notchPorch(), { walls: lShapedWalls() })
    mounted.turnSnappingOff()
    const onTheFace = { x: WING_FACE_X_MM, y: NOTCH_WEST_HANDLE.y }

    mounted.pressDown(NOTCH_WEST_HANDLE)
    mounted.dragTo(onTheFace)
    mounted.release(onTheFace)

    const west = sortedCorners(mounted.storedPorch()!).map((corner) => corner.x)
    expect(west[0]).toBe(WING_FACE_X_MM)
  })
})
