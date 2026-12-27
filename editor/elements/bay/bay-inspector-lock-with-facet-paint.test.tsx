import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  both,
  BRICK,
  CREAM,
  facetPaint,
  SAGE,
} from '../../../core/bay/bay-facet-paint-test-support'
import { HOUSE_FLOOR_ID, houseFloor, houseProject } from '../../../core/bay/bay-house-test-support'
import { sampleBoxBay } from '../../../core/bay/bay-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { bayEditor } from './bay-editor'
import { BAY_REF, enter, lockButton, pressLock, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

const LEVEL_BOX = sampleBoxBay({ side: 'negative', depth: 600 })
const SKEWED_BOX = { ...LEVEL_BOX, endDepth: 700 }
const PAINT = facetPaint('bay-1', [both(SAGE), both(CREAM), both(BRICK)])

/** The inspector of a box bay in the sample house with a finish on each of its three facets. */
function renderPaintedBay(bay = LEVEL_BOX) {
  return renderElementInspector(bayEditor, {
    project: { ...houseProject(houseFloor([bay])), paint: structuredClone(PAINT) },
    element: BAY_REF,
    activeFloorId: HOUSE_FLOOR_ID,
  }).session
}

describe('the finishes on the facets of a box bay whose lock is released', () => {
  it('stay on their facets while a side is typed, the lock pressed, and both undone', async () => {
    const session = renderPaintedBay()
    await pressLock()

    await enter('Left side', '0.7')
    expect(storedBay(session)?.endDepth).toBeDefined()
    expect(session.getProject().paint).toEqual(PAINT)
    await pressLock()
    expect(storedBay(session)).not.toHaveProperty('endDepth')
    expect(session.getProject().paint).toEqual(PAINT)

    act(() => void session.undo())
    expect(storedBay(session)?.endDepth).toBeDefined()
    expect(lockButton()).toHaveAttribute('aria-pressed', 'false')
    act(() => void session.undo())
    expect(storedBay(session)).toEqual(LEVEL_BOX)
    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
    expect(session.getProject().paint).toEqual(PAINT)
    expect(session.canUndo()).toBe(false)
  })

  it('come back with both depths at one undo of a change to a bow window', async () => {
    const session = renderPaintedBay(SKEWED_BOX)

    await userEvent.setup().selectOptions(screen.getByLabelText('Type'), 'Bow window')
    expect(storedBay(session)).not.toHaveProperty('endDepth')
    expect(session.getProject().paint).not.toEqual(PAINT)
    act(() => void session.undo())

    expect(storedBay(session)).toEqual(SKEWED_BOX)
    expect(session.getProject().paint).toEqual(PAINT)
  })
})
