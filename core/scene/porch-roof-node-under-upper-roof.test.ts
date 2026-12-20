import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from '../elements/element-kind'
import { createEmptyProject } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Project } from '../model/types'
import {
  joinedSamplePorch,
  roofOfCorners,
  sampleFloor,
  UPPER_FLOOR_ELEVATION_MM,
} from '../roof/joined-roof-samples-test-support'
import {
  between,
  hasLine,
  hasLineThrough,
  joinedLinesOf,
} from '../roof/joined-roof-lines-test-support'
import { isSameLineSet } from '../roof/roof-samples-test-support'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { nodesOf } from './nodes-of'
import { porchKind } from './porch-kind'
import { roofKind } from './roof-kind'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const GROUND_PLATE_MM = 2700
const UPPER_PLATE_MM = 100
const UPPER_OVERHANG_MM = 400
const HOUSE_WIDTH_MM = 10_000
const HOUSE_DEPTH_MM = 6000

const registry = createElementKindRegistry([roofKind, porchKind])

function corner(x: number, y: number) {
  return { point: { x, y }, kind: 'eave' as const }
}

/** A hip roof over the house on the floor above the porch, reaching out past the walls. */
function upperRoof(): Roof {
  const corners = [
    corner(0, 0),
    corner(HOUSE_WIDTH_MM, 0),
    corner(HOUSE_WIDTH_MM, HOUSE_DEPTH_MM),
    corner(0, HOUSE_DEPTH_MM),
  ]
  return {
    ...roofOfCorners('upper-roof', corners, UPPER_OVERHANG_MM),
    plateHeight: UPPER_PLATE_MM,
  }
}

function underUpperRoof(porchId: string, porch: Porch) {
  const empty = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const floors = [
    sampleFloor('ground', 0, { porches: [porch] }),
    sampleFloor('upper', UPPER_FLOOR_ELEVATION_MM, { roofs: [upperRoof()] }),
  ]
  const project: Project = { ...empty, floors }
  const node = nodesOf(createSceneGraphDeriver(registry).derive(project), porchKind).find(
    (candidate) => candidate.porchId === porchId,
  )
  if (node?.roof === undefined) throw new Error(`no roof node for ${porchId}`)
  return { project, lines: node.roof.lines }
}

describe('the roof node of a wrap-around porch under the overhang of a roof on the floor above', () => {
  const { lines } = underUpperRoof(
    'porch-wrap-around',
    wrapAroundPorch({ plateHeight: GROUND_PLATE_MM }),
  )

  it('keeps the abutment line where the porch meets the overhang beside the east wall', () => {
    expect(hasLine(lines, between([10_000, -400, 2700], [9200, -400, 2900]))).toBe(true)
    expect(hasLine(lines, between([10_000, 0, 2700], [10_000, -400, 2700]))).toBe(true)
  })

  it('keeps the abutment line where the porch meets the overhang beside the west wall', () => {
    expect(hasLine(lines, between([-400, 6000, 2700], [-400, 5200, 2900]))).toBe(true)
    expect(hasLine(lines, between([-400, 6000, 2700], [0, 6000, 2700]))).toBe(true)
  })

  it('still drops the abutment line across the mouth where the porch roof goes on past the wall', () => {
    expect(hasLineThrough(lines, 'abutment', { x: -1000, y: 0 })).toBe(false)
    expect(hasLineThrough(lines, 'abutment', { x: 5000, y: 0 })).toBe(true)
  })
})

describe('the roof node of a porch that is one body under the same roof', () => {
  it('keeps every line that the joined roof of its body has', () => {
    const porch = joinedSamplePorch({ plateHeight: GROUND_PLATE_MM })
    const { project, lines } = underUpperRoof(porch.id, porch)
    expect(isSameLineSet(lines, joinedLinesOf(project, porch.id))).toBe(true)
  })
})
