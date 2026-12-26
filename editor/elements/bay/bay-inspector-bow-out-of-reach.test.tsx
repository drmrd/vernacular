import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import { BAY_KIND_ID } from '../../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWalls,
} from '../../../core/bay/bay-house-test-support'
import { sampleBowBay } from '../../../core/bay/bay-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { bayEditor } from './bay-editor'
import { enter, resetBayMeasureFace, storedBay } from './bay-inspector-test-support'

afterEach(() => {
  cleanup()
  resetBayMeasureFace()
})

const BOW = sampleBowBay({ side: 'negative' })
const THICK_WALL_MM = 316

function renderBowInAThickWall() {
  const walls = houseWalls().map((wall) => ({ ...wall, thickness: THICK_WALL_MM }))
  return renderElementInspector(bayEditor, {
    project: houseProject(houseFloor([BOW], { walls })),
    element: { kind: BAY_KIND_ID, id: BOW.id },
    activeFloorId: HOUSE_FLOOR_ID,
  })
}

describe('a width typed on a bow that no bow on its wall can have', () => {
  it('shows why, leaves the bay as it was, and leaves nothing to undo', async () => {
    const { session } = renderBowInAThickWall()

    await enter('Width', '750 mm')

    expect(screen.getByText('No bow window on this wall can have that size')).toBeInTheDocument()
    expect(storedBay(session)).toEqual(BOW)
    expect(session.canUndo()).toBe(false)
  })
})
