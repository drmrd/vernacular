import { describe, expect, it } from 'vitest'

import {
  finishRegionFaces,
  finishRegionRef,
  surfaceKey,
  wallHeight,
  type FinishRegionScope,
} from '../core'
import { HARNESS_FIXTURES } from '../bridge/react/harness-fixtures'
import { resolveHarnessFinishRegions } from './harness-finish-regions'

const NAMED: readonly [
  string,
  'adjacent-rooms-finishes' | 'every-roof-building',
  FinishRegionScope,
][] = [
  ['wainscot', 'adjacent-rooms-finishes', { kind: 'room', roomRecordId: 'left-room' }],
  ['brick-base', 'every-roof-building', { kind: 'story-exterior', floorId: 'ground' }],
]

describe('the finish regions of the scene harness', () => {
  it.each(NAMED)('%s lies on walls of the %s scene, with its paint', (name, scene, scope) => {
    const { regions, paint } = resolveHarnessFinishRegions(name)!
    const fixture = HARNESS_FIXTURES[scene]
    const geometry = fixture.planGeometry![0]!
    const input = { geometry, wallTopMm: wallHeight(fixture.walls[0]!), regions, paint }

    expect(regions.map((region) => region.scope)).toEqual([scope])
    for (const region of regions) {
      expect(finishRegionFaces(input, region.id)).not.toEqual([])
    }
    expect(Object.keys(paint)).toEqual(regions.map((each) => surfaceKey(finishRegionRef(each))))
  })

  it.each([null, '', 'unknown'])('are none for the name %j', (name) => {
    expect(resolveHarnessFinishRegions(name)).toBeUndefined()
  })
})
