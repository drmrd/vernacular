import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { solidTreatment, type NamedColor, type Project } from '../../../core'
import {
  CHIMNEY_ID,
  chosenSwatches,
  distinctSwatches,
  projectWith,
  renderStackIn,
  stack,
} from './chimney-inspector-test-support'

afterEach(cleanup)

const [FIRST, SECOND, THIRD] = distinctSwatches()
const KEY = `chimney:${CHIMNEY_ID}`
const OTHER_STACK_ID = 'c2'
const OTHER_KEY = `chimney:${OTHER_STACK_ID}`

function paintedWith(entries: Record<string, NamedColor>, ...more: ReturnType<typeof stack>[]) {
  const project: Project = projectWith([stack(), ...more])
  project.paint = Object.fromEntries(
    Object.entries(entries).map(([key, named]) => [key, solidTreatment(named.color, 'matte')]),
  )
  return project
}

function swatch(named: NamedColor): HTMLElement {
  return screen.getByRole('button', { name: named.name })
}

describe('Chimney editor inspector Finish section', () => {
  it('shows the Finish section after the measure fields', () => {
    renderStackIn(projectWith([stack()]))

    const label = screen.getByText('Finish')
    const lastMeasure = screen.getByLabelText('Height above roof')
    expect(lastMeasure.compareDocumentPosition(label)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(swatch(FIRST)).toBeInTheDocument()
  })

  it('stores a chosen finish under the chimney entry of the paint and takes it back in one undo step', async () => {
    const user = userEvent.setup()
    const { session } = renderStackIn(projectWith([stack()]))

    await user.click(swatch(FIRST))

    expect(session.getProject().paint).toEqual({ [KEY]: solidTreatment(FIRST.color, 'matte') })
    expect(chosenSwatches()).toEqual([FIRST.name])
    act(() => session.undo())
    expect(session.getProject().paint?.[KEY]).toBeUndefined()
    expect(session.canUndo()).toBe(false)
  })

  it('shows the earlier swatch again after an undo of a finish', async () => {
    const user = userEvent.setup()
    const { session } = renderStackIn(paintedWith({ [KEY]: FIRST }))
    expect(chosenSwatches()).toEqual([FIRST.name])

    await user.click(swatch(SECOND))
    expect(chosenSwatches()).toEqual([SECOND.name])
    act(() => session.undo())

    expect(chosenSwatches()).toEqual([FIRST.name])
  })

  it('changes only the selected stack when the project holds two', async () => {
    const user = userEvent.setup()
    const other = { ...stack(), id: OTHER_STACK_ID, position: { x: 6000, y: 1500 } }
    const { session } = renderStackIn(paintedWith({ [OTHER_KEY]: THIRD }, other))

    await user.click(swatch(FIRST))

    expect(session.getProject().paint).toEqual({
      [KEY]: solidTreatment(FIRST.color, 'matte'),
      [OTHER_KEY]: solidTreatment(THIRD.color, 'matte'),
    })
    act(() => session.undo())
    expect(session.getProject().paint).toEqual({
      [OTHER_KEY]: solidTreatment(THIRD.color, 'matte'),
    })
  })
})
