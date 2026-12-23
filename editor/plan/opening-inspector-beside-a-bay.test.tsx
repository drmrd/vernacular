import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RESIZE_OPENING, type ProjectCommand } from '../../core'
import { sampleBay } from '../../core/bay/bay-test-support'
import { HEIGHT_MM, SILL_HEIGHT_MM, renderInspector } from './opening-inspector-test-support'

afterEach(cleanup)

// The selected opening stands on wall `w1` with its center at 1000. This bay starts at 1900, so
// the widest span centered on the opening that stays clear of it is 1800 mm.
const bayAhead = sampleBay({ id: 'bay-ahead', hostWallId: 'w1', position: 2500, width: 1200 })
const bayOnAnotherWall = { ...bayAhead, hostWallId: 'w2' }

async function typeWidthOfThreeMeters(bays: (typeof bayAhead)[]) {
  const dispatch = vi.fn()
  const user = userEvent.setup()
  renderInspector(dispatch, 'metric', { siblingBays: bays })
  const widthInput = screen.getByLabelText(/width/i)
  await user.clear(widthInput)
  await user.type(widthInput, '3{Enter}')
  return (dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof RESIZE_OPENING>).params.dimensions
}

describe('the opening inspector beside a bay', () => {
  it('clamps a committed width to the largest span that stays clear of a bay on the wall', async () => {
    const dimensions = await typeWidthOfThreeMeters([bayAhead])

    expect(dimensions).toEqual({ width: 1800, height: HEIGHT_MM, sillHeight: SILL_HEIGHT_MM })
  })

  it('commits the width asked for when the only bay stands on another wall', async () => {
    const dimensions = await typeWidthOfThreeMeters([bayOnAnotherWall])

    expect(dimensions.width).toBe(3000)
  })
})
