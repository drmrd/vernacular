import { useState } from 'react'
import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  createUnderlay,
  removeRoof,
  ROOF_KIND_ID,
  UNDERLAY_KIND_ID,
  type Project,
} from '../../core'
import { buildChimneyRoofProject } from '../../bridge/react/roof-harness-fixtures'
import { createElementEditorRegistry, type ElementInspectorProps } from '../elements/element-editor'
import { testElementEditor } from '../elements/element-editor-test-support'
import { renderInspectorOn } from './inspector-test-support'

afterEach(cleanup)

const ROOF_REF = { kind: ROOF_KIND_ID, id: 'roof' }
const SECOND_ROOF_ID = 'second-roof'

function RoofProbe({ element, nodes, project, activeFloorId, dispatch }: ElementInspectorProps) {
  const [mark, setMark] = useState('fresh')
  return (
    <section aria-label="Roof probe">
      <p>{`element ${element.kind}:${element.id}`}</p>
      <p>{`nodes ${nodes.length}`}</p>
      <p>{`project ${project.meta.name}`}</p>
      <p>{`active floor ${activeFloorId}`}</p>
      <p>{`state ${mark}`}</p>
      <button onClick={() => dispatch(removeRoof(activeFloorId ?? '', element.id))}>
        Remove the roof
      </button>
      <button onClick={() => setMark('marked')}>Mark the section</button>
    </section>
  )
}

const roofEditors = createElementEditorRegistry([
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  testElementEditor({ kind: ROOF_KIND_ID, Inspector: RoofProbe }),
])

function projectWithTwoRoofs(): Project {
  const project = buildChimneyRoofProject()
  const [floor] = project.floors
  const [roof] = floor?.roofs ?? []
  if (floor === undefined || roof === undefined) throw new Error('expected a floor with a roof')
  return {
    ...project,
    floors: [{ ...floor, roofs: [roof, { ...roof, id: SECOND_ROOF_ID }] }],
  }
}

describe('Inspector section of the editor entry for the selected kind', () => {
  it('shows the section of the entry for the kind of the one selected element', () => {
    const { selection } = renderInspectorOn(buildChimneyRoofProject(), { editors: roofEditors })
    act(() => {
      selection.select(ROOF_REF)
    })

    expect(screen.getByRole('region', { name: 'Roof probe' })).toBeInTheDocument()
  })

  it('gives the section the element, its nodes, the project, the active floor, and a dispatch that changes the document', async () => {
    const user = userEvent.setup()
    const { selection, session } = renderInspectorOn(buildChimneyRoofProject(), {
      editors: roofEditors,
    })
    act(() => {
      selection.select(ROOF_REF)
    })

    expect(screen.getByText('element roof:roof')).toBeInTheDocument()
    expect(screen.getByText('nodes 1')).toBeInTheDocument()
    expect(screen.getByText('project Roof harness')).toBeInTheDocument()
    expect(screen.getByText('active floor demo')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove the roof' }))
    expect(session.getProject().floors[0]?.roofs ?? []).toEqual([])
  })

  it('shows no section for a kind with no entry', () => {
    const underlay = createUnderlay({
      image: { scope: 'project', contentHash: 'deadbeef' },
      width: 1024,
      height: 768,
    })
    const project = buildChimneyRoofProject()
    const { selection } = renderInspectorOn(
      { ...project, floors: [{ ...project.floors[0]!, underlays: [underlay] }] },
      { editors: roofEditors },
    )
    act(() => {
      selection.select({ kind: UNDERLAY_KIND_ID, id: underlay.id })
    })

    expect(screen.getByText('1 selected')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Roof probe' })).not.toBeInTheDocument()
  })

  it('shows no entry section for two selected elements', () => {
    const { selection } = renderInspectorOn(projectWithTwoRoofs(), { editors: roofEditors })
    act(() => {
      selection.setSelection([ROOF_REF, { kind: ROOF_KIND_ID, id: SECOND_ROOF_ID }])
    })

    expect(screen.queryByRole('region', { name: 'Roof probe' })).not.toBeInTheDocument()
  })

  it('mounts a new section when another element of the same kind is selected', async () => {
    const user = userEvent.setup()
    const { selection } = renderInspectorOn(projectWithTwoRoofs(), { editors: roofEditors })
    act(() => {
      selection.select(ROOF_REF)
    })
    await user.click(screen.getByRole('button', { name: 'Mark the section' }))
    expect(screen.getByText('state marked')).toBeInTheDocument()

    act(() => {
      selection.select({ kind: ROOF_KIND_ID, id: SECOND_ROOF_ID })
    })

    expect(screen.getByText('element roof:second-roof')).toBeInTheDocument()
    expect(screen.getByText('state fresh')).toBeInTheDocument()
  })
})
