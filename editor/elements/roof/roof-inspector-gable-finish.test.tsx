import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  ROOF_KIND_ID,
  builtinCladdingPatterns,
  createFloor,
  getEntry,
  storyExteriorRef,
  surfaceKey,
  treatmentForPattern,
} from '../../../core'
import { GABLE_KINDS, sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { claddingOf, paintOf } from '../../paint/cladding-values-fixtures-test-support'
import { newHouseProject } from '../../paint/texture-picker-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { roofEditor } from './roof-editor'

afterEach(cleanup)

const STORY_KEY = surfaceKey(storyExteriorRef('f1'))
const GABLE_KEY = 'gable-wall:roof-sample:east:outside'
const STONE = claddingOf('coursed-stone')
const SHINGLES = treatmentForPattern(getEntry(builtinCladdingPatterns, 'shingle-siding')!)

function cladHouseWithGableRoof() {
  const project = newHouseProject()
  const floor = createFloor('Ground', { id: 'f1', elevation: 0 })
  project.floors = [{ ...floor, roofs: [sampleRoof(GABLE_KINDS)] }]
  project.paint = paintOf([storyExteriorRef('f1'), STONE])
  return project
}

const radio = (name: string) => screen.getByRole('radio', { name })

describe('Roof inspector gable wall finish', () => {
  it('finishes the outside of one gable over the cladding of its story, and undoes it', async () => {
    const user = userEvent.setup()
    const { session } = renderElementInspector(roofEditor, {
      project: cladHouseWithGableRoof(),
      element: { kind: ROOF_KIND_ID, id: 'roof-sample' },
    })

    await user.click(screen.getByRole('button', { name: 'East gable' }))
    expect(radio('Coursed stone')).toBeChecked()
    await user.click(radio('Shingle siding'))

    expect(session.getProject().paint).toStrictEqual({
      [STORY_KEY]: STONE,
      [GABLE_KEY]: SHINGLES,
    })
    expect(radio('Shingle siding')).toBeChecked()

    act(() => {
      session.undo()
    })

    expect(session.getProject().paint).toStrictEqual({ [STORY_KEY]: STONE })
    expect(radio('Coursed stone')).toBeChecked()
  })
})
