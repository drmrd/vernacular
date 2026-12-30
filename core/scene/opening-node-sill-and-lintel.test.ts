import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import { createOpening } from '../model/factories'
import type { Opening } from '../model/types'
import { deriveSceneGraph } from './scene-graph'

const STORED_SILL = { kind: 'stone', height: 150, projection: 45, extension: 60 } as const
const STORED_LINTEL = { kind: 'none' } as const

function windowWith(stored: Pick<Opening, 'sill' | 'lintel'>): Opening {
  const window = createOpening({
    id: 'window-1',
    type: 'double-hung-window',
    hostWallId: 'south',
    position: 1500,
  })
  return { ...window, ...stored }
}

function nodeOf(window: Opening) {
  const project = houseProject(houseFloor([], { openings: [window] }))
  const [node] = deriveSceneGraph(project).openings
  if (!node) throw new Error('The house has one opening')
  return node
}

describe('the scene node of an opening', () => {
  it('carries the stored sill and lintel', () => {
    const node = nodeOf(windowWith({ sill: STORED_SILL, lintel: STORED_LINTEL }))

    expect(node.sill).toStrictEqual(STORED_SILL)
    expect(node.lintel).toStrictEqual(STORED_LINTEL)
  })

  it.each([
    ['sill', 'lintel'],
    ['lintel', 'sill'],
  ] as const)('has no %s key when only the %s is stored', (absent, stored) => {
    const node = nodeOf(windowWith({ [stored]: { kind: 'stone' } }))

    expect(node[stored]).toStrictEqual({ kind: 'stone' })
    expect(absent in node).toBe(false)
  })

  it('has neither key when the opening stores neither', () => {
    const node = nodeOf(windowWith({}))

    expect('sill' in node).toBe(false)
    expect('lintel' in node).toBe(false)
  })

  it('has neither key on a facet window of a bay', () => {
    const project = houseProject(houseFloor([southBay()]))

    const facetWindows = deriveSceneGraph(project).openings

    expect(facetWindows).toHaveLength(3)
    for (const node of facetWindows) {
      expect('sill' in node).toBe(false)
      expect('lintel' in node).toBe(false)
    }
  })
})
