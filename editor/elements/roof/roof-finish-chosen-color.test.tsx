import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../../bridge'
import { solidTreatment } from '../../../core'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { distinctSwatches } from '../chimney/chimney-inspector-test-support'
import { RoofFinishSection } from './roof-finish-section'

afterEach(cleanup)

const [CHOSEN] = distinctSwatches()

type User = ReturnType<typeof userEvent.setup>

const PRESSES: [string, (user: User, swatch: HTMLElement) => Promise<void>][] = [
  ['a click', (user, swatch) => user.click(swatch)],
  [
    'the Enter key',
    async (user, swatch) => {
      swatch.focus()
      await user.keyboard('{Enter}')
    },
  ],
  [
    'the Space key',
    async (user, swatch) => {
      swatch.focus()
      await user.keyboard(' ')
    },
  ],
]

describe('the Finish section of a roof, when the color it shows as chosen is pressed again', () => {
  it.each(PRESSES)(
    'dispatches nothing, so it makes no undo step, with %s',
    async (_name, press) => {
      const user = userEvent.setup()
      const dispatch = vi.fn()
      const chosen = solidTreatment(CHOSEN.color, 'matte')
      render(
        <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
          <RoofFinishSection
            roof={sampleRoof()}
            treatmentFor={() => chosen}
            recent={[]}
            dispatch={dispatch}
          />
        </SurfaceSelectionProvider>,
      )
      const swatch = screen.getByRole('button', { name: CHOSEN.name })
      expect(swatch).toHaveAttribute('aria-pressed', 'true')

      await press(user, swatch)

      expect(dispatch).not.toHaveBeenCalled()
    },
  )
})
