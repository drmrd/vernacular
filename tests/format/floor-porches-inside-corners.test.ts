// @vitest-environment node
// Pure byte/zip logic; node aligns Uint8Array realms with the fflate-backed codec.
import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, decodeDocument, encodeDocument } from '../../core'
import type { Porch, Project } from '../../core'
import {
  entryBayPorch,
  insideCornerPorch,
  threeSidedPorch,
  wrapAroundPorch,
} from '../../core/porch/porch-inside-corner-samples-test-support'
import { valueOf } from './schema-revision-test-support'

const FLOOR_ID = 'floor-1'

function projectWith(porches: Porch[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: FLOOR_ID })
  floor.porches = porches
  project.floors = [floor]
  return project
}

describe('the porches with inside corners of a floor', () => {
  it.each([
    ['a wrap-around porch', wrapAroundPorch()],
    ['a porch around three sides', threeSidedPorch()],
    ['a porch in the angle of an L-shaped house', insideCornerPorch()],
    ['a porch with an entry bay', entryBayPorch()],
  ])('survive an encode and a decode: %s', (_name, porch) => {
    const decoded = valueOf(decodeDocument(encodeDocument(projectWith([porch]), undefined).bytes))

    expect(decoded.project.floors[0]?.porches).toEqual([porch])
  })
})
