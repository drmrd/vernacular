import { describe, expect, it } from 'vitest'
import { deriveSceneGraph, type SurfaceRef } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { isSurfaceOfSelection, paintTargetForSelection } from './entity-surface'
import { sceneOfRooms } from './entity-surface-test-support'

const SELECTED_BAY = new Set(['bay:bay-1'])
const FACET_COUNT = 3
const FACETS = Array.from({ length: FACET_COUNT }, (_, index) => `bay:bay-1:facet:${index}`)
const SIDES = ['left', 'right'] as const

function faceOf(wallId: string, side: 'left' | 'right'): SurfaceRef {
  return { kind: 'wall-face', wallId, side }
}

describe('the paint target of a selected bay', () => {
  it('is the left face of its first facet when no surface of the bay is the target yet', () => {
    const drawnWall = faceOf('south', 'left')
    const floor: SurfaceRef = { kind: 'floor', floorId: 'ground' }

    for (const active of [null, drawnWall, floor]) {
      const change = paintTargetForSelection(SELECTED_BAY, active, sceneOfRooms())

      expect(change).toEqual({ kind: 'select', surface: faceOf(FACETS[0] ?? '', 'left') })
    }
  })

  it.each(FACETS.flatMap((facet) => SIDES.map((side) => [facet, side] as const)))(
    'keeps the face of %s on its %s side when that face is the target, as picked in 3D',
    (facet, side) => {
      const change = paintTargetForSelection(SELECTED_BAY, faceOf(facet, side), sceneOfRooms())

      expect(change).toEqual({ kind: 'keep' })
    },
  )

  it('does not keep the face of a facet of another bay, even one whose id starts the same', () => {
    for (const other of ['bay:bay-2:facet:0', 'bay:bay-10:facet:0']) {
      const change = paintTargetForSelection(SELECTED_BAY, faceOf(other, 'left'), sceneOfRooms())

      expect(change.kind, other).toBe('select')
    }
  })
})

describe('the surfaces of a selected bay', () => {
  const graph = deriveSceneGraph(houseProject(houseFloor([southBay()])))

  it.each(FACETS.flatMap((facet) => SIDES.map((side) => [facet, side] as const)))(
    'include the face of %s on its %s side, so paint reaches every facet',
    (facet, side) => {
      expect(isSurfaceOfSelection(faceOf(facet, side), SELECTED_BAY, graph)).toBe(true)
    },
  )

  it('leave out the faces of the drawn walls and of the facets of another bay', () => {
    for (const other of ['south', 'bay:bay-2:facet:0']) {
      expect(isSurfaceOfSelection(faceOf(other, 'left'), SELECTED_BAY, graph), other).toBe(false)
    }
  })

  it('include no face when the bay is not the only entity selected', () => {
    const selection = new Set(['bay:bay-1', 'wall:north'])

    expect(isSurfaceOfSelection(faceOf(FACETS[0] ?? '', 'left'), selection, graph)).toBe(false)
  })
})

describe('the surfaces of a selected bay that is set aside', () => {
  it('include no face, because the scene graph holds no facet wall of it to paint', () => {
    // 7800 wide at 4000 is 100 to 7900, which leaves less than a wall thickness at each end.
    const tooWide = southBay({ id: 'too-wide', width: 7800 })
    const graph = deriveSceneGraph(houseProject(houseFloor([tooWide])))
    const selected = new Set(['bay:too-wide'])

    expect(graph.walls.some((wall) => wall.id.startsWith('bay:too-wide:'))).toBe(false)
    expect(isSurfaceOfSelection(faceOf('bay:too-wide:facet:0', 'left'), selected, graph)).toBe(
      false,
    )
  })
})
