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
  type Project,
  type Roof,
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

function cladHouseWithGableRoof(roof: Roof = sampleRoof(GABLE_KINDS)) {
  const project = newHouseProject()
  const floor = createFloor('Ground', { id: 'f1', elevation: 0 })
  project.floors = [{ ...floor, roofs: [roof] }]
  project.paint = paintOf([storyExteriorRef('f1'), STONE])
  return project
}

const radio = (name: string) => screen.getByRole('radio', { name })
const button = (name: string) => screen.getByRole('button', { name })
const queryButton = (name: string) => screen.queryByRole('button', { name })

function inspectRoof(project: Project) {
  return renderElementInspector(roofEditor, {
    project,
    element: { kind: ROOF_KIND_ID, id: 'roof-sample' },
  })
}

describe('Roof inspector gable wall finish', () => {
  it('finishes the outside of one gable over the cladding of its story, and undoes it', async () => {
    const user = userEvent.setup()
    const { session } = inspectRoof(cladHouseWithGableRoof())

    await user.click(button('East gable'))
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

describe('Roof inspector finish options', () => {
  it('offers the trim of a roof with an overhang', () => {
    inspectRoof(cladHouseWithGableRoof())

    expect(button('Trim')).toBeInTheDocument()
  })

  it('offers no trim on a roof with no overhang, which has no soffit and no fascia', () => {
    inspectRoof(cladHouseWithGableRoof(sampleRoof(GABLE_KINDS, { overhang: 0 })))

    expect(button('East gable')).toBeInTheDocument()
    expect(queryButton('Trim')).not.toBeInTheDocument()
  })

  it('names the gables by the north of the site', () => {
    const project = cladHouseWithGableRoof()
    project.site = { northBearing: Math.PI / 2 }

    inspectRoof(project)

    expect(button('South gable')).toBeInTheDocument()
    expect(button('North gable')).toBeInTheDocument()
    expect(queryButton('East gable')).not.toBeInTheDocument()
  })

  it('shows the course height of a gable in inches in an imperial project', async () => {
    const project = cladHouseWithGableRoof()
    project.meta.units = 'imperial'
    inspectRoof(project)

    await userEvent.click(button('East gable'))

    expect(screen.getByRole('textbox', { name: 'Course height' })).toHaveValue('13.78')
  })
})
