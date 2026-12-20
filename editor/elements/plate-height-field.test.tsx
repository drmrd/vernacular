import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { rejectedOutcome } from '../plan/rejected-outcome-test-support'
import { PlateHeightField } from './plate-height-field'

afterEach(cleanup)

const REFUSAL_SENTENCE = 'The plate height must be above the deck.'
const INPUT_ID = 'plate-height-sample'
const MILLIMETERS_PER_METER = 1000
const SHOWN_HEIGHT_MM = 2400
const TYPED_HEIGHT_MM = 2700

/** The text a length field shows for a value in millimeters, as meters. */
function metersText(mm: number): string {
  return String(mm / MILLIMETERS_PER_METER)
}

interface RenderedField {
  onCommit: (plateHeight: number) => void
  onUseWallHeight: () => void
}

function renderField(
  followsWalls: boolean,
  handlers: Partial<RenderedField> = {},
): { onCommit: RenderedField['onCommit']; onUseWallHeight: RenderedField['onUseWallHeight'] } {
  const onCommit = handlers.onCommit ?? vi.fn()
  const onUseWallHeight = handlers.onUseWallHeight ?? vi.fn()
  render(
    <PlateHeightField
      inputId={INPUT_ID}
      units="metric"
      plateHeight={SHOWN_HEIGHT_MM}
      followsWalls={followsWalls}
      onCommit={onCommit}
      onUseWallHeight={onUseWallHeight}
    />,
  )
  return { onCommit, onUseWallHeight }
}

function plateHeightInput() {
  return screen.getByLabelText('Plate height')
}

describe('PlateHeightField', () => {
  it('shows the height in a field labeled "Plate height"', () => {
    renderField(false)

    expect(plateHeightInput()).toHaveValue(metersText(SHOWN_HEIGHT_MM))
  })

  it('commits a typed height', async () => {
    const user = userEvent.setup()
    const { onCommit } = renderField(false)

    await user.clear(plateHeightInput())
    await user.type(plateHeightInput(), `${metersText(TYPED_HEIGHT_MM)}{Enter}`)

    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit).toHaveBeenCalledWith(TYPED_HEIGHT_MM)
  })

  it('commits nothing when the plate follows the walls and the height is unchanged', async () => {
    const user = userEvent.setup()
    const { onCommit } = renderField(true)

    await user.click(plateHeightInput())
    await user.keyboard('{Enter}')
    await user.tab()

    expect(onCommit).not.toHaveBeenCalled()
  })

  it('commits an unchanged height on Enter when the plate is set by hand', async () => {
    const user = userEvent.setup()
    const { onCommit } = renderField(false)

    await user.click(plateHeightInput())
    await user.keyboard('{Enter}')

    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit).toHaveBeenCalledWith(SHOWN_HEIGHT_MM)
  })

  it('commits a changed height while the plate follows the walls', async () => {
    const user = userEvent.setup()
    const { onCommit } = renderField(true)

    await user.clear(plateHeightInput())
    await user.type(plateHeightInput(), `${metersText(TYPED_HEIGHT_MM)}{Enter}`)

    expect(onCommit).toHaveBeenCalledTimes(1)
    expect(onCommit).toHaveBeenCalledWith(TYPED_HEIGHT_MM)
  })

  it('offers "Use wall height" disabled while the plate follows the walls', () => {
    renderField(true)

    expect(screen.getByRole('button', { name: 'Use wall height' })).toBeDisabled()
  })

  it('calls onUseWallHeight when "Use wall height" is pressed', async () => {
    const user = userEvent.setup()
    const { onUseWallHeight } = renderField(false)

    await user.click(screen.getByRole('button', { name: 'Use wall height' }))

    expect(onUseWallHeight).toHaveBeenCalledTimes(1)
  })

  it('shows the message of a commit that was refused and marks the field invalid', async () => {
    const user = userEvent.setup()
    renderField(false, {
      onCommit: () =>
        rejectedOutcome({ rule: 'roof/plate-height', message: REFUSAL_SENTENCE, detail: null }),
    })

    await user.clear(plateHeightInput())
    await user.type(plateHeightInput(), `${metersText(TYPED_HEIGHT_MM)}{Enter}`)

    expect(screen.getByText(REFUSAL_SENTENCE)).toBeInTheDocument()
    expect(plateHeightInput()).toHaveAttribute('aria-invalid', 'true')
  })
})
