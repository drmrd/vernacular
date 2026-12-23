import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSurfaceSelectionStore, SurfaceSelectionProvider } from '../../bridge'
import { Inspector } from '../shell/inspector'
import { DOOR_CENTER, DOOR_WIDTH_MM, mountDragPlan } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const HALF = 2
const RIGHT_JAMB = { x: DOOR_CENTER.x + DOOR_WIDTH_MM / HALF, y: 0 }
const WIDER_BY_MM = 150

const inspector = (
  <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
    <Inspector />
  </SurfaceSelectionProvider>
)

describe('the inspector during a drag of a jamb of the selected door', () => {
  it('shows the width the drag has reached, before the release commits it', () => {
    const plan = mountDragPlan('opening', { beside: inspector })
    const width = screen.getByRole('textbox', { name: 'Width' })
    expect(width).toHaveValue('0.9')

    plan.pressDown(RIGHT_JAMB)
    plan.dragTo({ x: RIGHT_JAMB.x + WIDER_BY_MM, y: RIGHT_JAMB.y })

    expect(screen.getByRole('textbox', { name: 'Width' })).toHaveValue('1.05')
    expect(plan.session.getCommittedProject().floors[0]?.openings[0]?.width).toBe(DOOR_WIDTH_MM)
  })
})
