import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_METRIC_PREFERENCES } from '../../../core'
import { bayNodesOfHouse } from '../../../core/scene/bay-scene-node-test-support'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { bayEditor } from './bay-editor'
import { renderBayInspector, resetBayMeasureFace } from './bay-inspector-test-support'

afterEach(() => {
  cleanup()
  resetBayMeasureFace()
})

// At the inner face the sample bay is 2338 mm wide with a front of 1138 mm and sides of 849 mm; the
// depth stays 600 mm because its walls are as thick as the host wall. The choice is the one shared
// by every bay inspector and by the spoken size, so each case here picks it for itself.
async function chooseInnerFace(): Promise<void> {
  await userEvent.setup().click(screen.getByRole('button', { name: 'Inner face' }))
}

describe('the "Measure at" choice of a bay inspector, on the inner face', () => {
  it('shows the lengths at the inner face and speaks the size at the inner face', async () => {
    renderBayInspector()

    await chooseInnerFace()

    expect(screen.getByRole('button', { name: 'Inner face', pressed: true })).toBeInTheDocument()
    expect(screen.getByLabelText('Depth')).toHaveValue('0.6')
    expect(screen.getByLabelText('Left side')).toHaveValue('0.849')
    expect(screen.getByLabelText('Front')).toHaveValue('1.138')
    expect(screen.getByLabelText('Right side')).toHaveValue('0.849')
    expect(screen.getByLabelText('Width')).toHaveValue('2.338')
    const [node] = bayNodesOfHouse(southBay())
    expect(bayEditor.measure?.(node!, DEFAULT_METRIC_PREFERENCES)).toBe(
      ', 2.34 m wide, 60.0 cm deep',
    )
  })

  it('holds the inner face for the next bay inspector shown in the session', async () => {
    renderBayInspector()
    await chooseInnerFace()
    cleanup()

    renderBayInspector()

    expect(screen.getByRole('button', { name: 'Inner face', pressed: true })).toBeInTheDocument()
    expect(screen.getByLabelText('Width')).toHaveValue('2.338')
  })

  it('reads a typed width at the inner face', async () => {
    const { session } = renderBayInspector()
    await chooseInnerFace()

    const field = screen.getByLabelText('Width')
    await userEvent.setup().clear(field)
    await userEvent.setup().type(field, '3000 mm{Enter}')

    // The inner width is 2400 less 62.13, so 3000 mm at the inner face is a stored 3062.13 mm.
    expect(session.getProject().floors[0]?.bays?.[0]?.width).toBeCloseTo(3062.13, 1)
  })
})
