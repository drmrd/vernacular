import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  builtinMasonryCladdings,
  builtinPorchMaterials,
  surfaceKey,
  treatmentForPattern,
  type Project,
  type SurfaceRef,
} from '../../../core'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { porchEditor } from '../porch/porch-editor'
import { partLabels, pressedParts } from '../porch/porch-finish-section-test-support'
import {
  PORCH_FLOOR_ID,
  PORCH_REF,
  projectWithPorches,
} from '../porch/porch-inspector-test-support'
import { chimneyEditor } from './chimney-editor'
import { CHIMNEY_ID, CHIMNEY_REF, stack } from './chimney-inspector-test-support'

afterEach(cleanup)

const STACK: SurfaceRef = { kind: 'chimney', chimneyId: CHIMNEY_ID }
const STEPS: SurfaceRef = { kind: 'porch-part', porchId: PORCH_REF.id, part: 'steps' }
const [FIRST_MASONRY] = Object.values(builtinMasonryCladdings.entries)

/** A house with a stack and a masonry porch, so "Masonry" is a material and a list of finishes. */
function houseWithAStackAndAPorch(): Project {
  const porch = samplePorch({ deckMaterial: 'masonry' })
  return { ...projectWithPorches([porch], { gradeElevation: -1200 }), chimneys: [stack()] }
}

const renderStack = () =>
  renderElementInspector(chimneyEditor, {
    project: houseWithAStackAndAPorch(),
    element: CHIMNEY_REF,
  })

const renderPorch = () =>
  renderElementInspector(porchEditor, {
    project: houseWithAStackAndAPorch(),
    element: PORCH_REF,
    activeFloorId: PORCH_FLOOR_ID,
  })

const namesOf = (elements: HTMLElement[]) => elements.map((element) => element.textContent)

describe('a chimney stack and a masonry porch in one project', () => {
  it('gives the stack a list of masonry finishes, and no part of the porch to choose', () => {
    renderStack()

    expect(screen.getByRole('group', { name: 'Masonry' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Applies to' })).toBeNull()
    expect(screen.queryByLabelText('Deck material')).toBeNull()
  })

  it('gives the porch masonry as a material of its deck, and no list of masonry finishes', () => {
    renderPorch()

    const material = screen.getByLabelText('Deck material')
    const materials = Object.values(builtinPorchMaterials.entries).map(({ name }) => name)
    expect(namesOf(within(material).getAllByRole('option'))).toEqual(materials)
    expect(material).toHaveDisplayValue('Masonry')
    expect(screen.queryByRole('group', { name: 'Masonry' })).toBeNull()
    expect(partLabels()).toContain('Steps')
  })

  it('paints the stack alone while a part of the porch is still the paint target', async () => {
    const { session, surfaceSelection } = renderStack()
    act(() => surfaceSelection.select(STEPS))

    await userEvent.setup().click(screen.getByRole('radio', { name: FIRST_MASONRY!.name }))

    expect(session.getProject().paint).toEqual({
      [surfaceKey(STACK)]: treatmentForPattern(FIRST_MASONRY!),
    })
  })

  it('starts the finish of the porch on its deck while the stack is still the paint target', () => {
    const { surfaceSelection } = renderPorch()

    act(() => surfaceSelection.select(STACK))

    expect(pressedParts()).toEqual(['Deck'])
  })
})
