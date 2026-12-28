import { describe, expect, it } from 'vitest'
import { finishRegionProblems } from '../index'
import type { FaceSpan, FinishRegion } from '../model/finish-regions'
import {
  LEFT,
  alongSpans,
  bandPart,
  coverLines,
  fromBottom,
  fromTop,
  houseInput,
  side,
} from './finish-region-covers-test-support'

const SOUND = side('south', 'left')
const GONE = side('attic', 'left')
const OUTDOORS = side('south', 'right')
const NEXT_ROOM = side('east', 'left')

/** A region with a frieze on the west wall and then a wainscot along the spans. */
function panels(...spans: FaceSpan[]): FinishRegion {
  const frieze = bandPart({
    run: alongSpans(side('west', 'left')),
    bottom: fromTop(300),
    top: fromTop(0),
  })
  const wainscot = bandPart({ run: alongSpans(...spans), top: fromBottom(900) })
  return { id: 'panels', scope: LEFT, parts: [frieze, wainscot] }
}

const NOT_IN_SCOPE = { regionId: 'panels', partIndex: 1, problem: 'wall-not-in-scope' }

describe('a span that names a wall side outside the scope', () => {
  it('is skipped, and the other spans and parts still cover', () => {
    const input = houseInput({ regions: [panels(GONE, OUTDOORS, NEXT_ROOM, SOUND)] })

    expect(coverLines(input)).toEqual([
      'south left panels: 50 to 2950 at 0 to 900',
      'west left panels: 50 to 3950 at 2100 to 2400',
    ])
  })

  it.each([
    ['a wall that is not there', GONE],
    ['a side that faces outdoors', OUTDOORS],
    ['a side that faces the next room', NEXT_ROOM],
  ])('is a problem of its part for %s', (_, face) => {
    const input = houseInput({ regions: [panels(SOUND, face)] })

    expect(finishRegionProblems(input)).toEqual([NOT_IN_SCOPE])
  })

  it('gives one problem for a part with several of them', () => {
    const input = houseInput({ regions: [panels(GONE, OUTDOORS, SOUND)] })

    expect(finishRegionProblems(input)).toEqual([NOT_IN_SCOPE])
  })
})

describe('a region whose walls are all in its scope', () => {
  it('has no problem', () => {
    const input = houseInput({ regions: [panels(SOUND)] })

    expect(finishRegionProblems(input)).toEqual([])
  })

  it('has no problem when its run excepts a wall that is not there', () => {
    const run = { kind: 'all' as const, except: [GONE] }
    const region: FinishRegion = { id: 'panels', scope: LEFT, parts: [bandPart({ run })] }

    const input = houseInput({ regions: [region] })

    expect(finishRegionProblems(input)).toEqual([])
    expect(coverLines(input)).toHaveLength(4)
  })
})
