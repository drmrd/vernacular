import { describe, expect, it } from 'vitest'
import type { FaceSpan, WallFaceId } from '../../core'
import { spanWithSeenEnds, type SeenEnds } from './face-side-words'

type Side = WallFaceId['side']

const AT_BOTH_ENDS: SeenEnds = {
  left: { from: 'left', mm: 0 },
  right: { from: 'right', mm: 0 },
}
const AWAY_FROM_ITS_END: SeenEnds = {
  left: { from: 'right', mm: 0 },
  right: { from: 'center', mm: 0 },
}

describe('the span of two ends as a person sees them', () => {
  it.each<Side>(['left', 'right'])(
    'leaves out an end that is 0 from its own end of the wall, on a %s side',
    (side) => {
      const face = { wallId: 'south', side }

      expect(spanWithSeenEnds(face, AT_BOTH_ENDS)).toEqual(face)
    },
  )

  it.each<[Side, Pick<FaceSpan, 'from' | 'to'>]>([
    ['left', { from: { from: 'center', mm: 0 }, to: { from: 'start', mm: 0 } }],
    ['right', { from: { from: 'end', mm: 0 }, to: { from: 'center', mm: 0 } }],
  ])('keeps a 0 from the other end of the wall or from its middle, on a %s side', (side, ends) => {
    const face = { wallId: 'south', side }

    expect(spanWithSeenEnds(face, AWAY_FROM_ITS_END)).toEqual({ ...face, ...ends })
  })
})
