import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import {
  BUILTIN_ELEMENT_KINDS,
  ROOF_KIND_ID,
  createEmptyProject,
  type Command,
  type Project,
  type Roof,
} from '../../../core'
import {
  crossGableRoof,
  mainRoof,
  oneStory,
} from '../../../core/roof/joined-roof-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { singleSelectedElement } from '../selected-element'
import { RoofInspector } from './roof-inspector'

afterEach(cleanup)

const GABLE_REF = { kind: ROOF_KIND_ID, id: 'roof-gable' }
const NORTH_Y_PAST_THE_MAIN_RIDGE_MM = 5000
const SHORT_NORTH_Y_MM = 1000
const NORTH_BEARING_QUARTER_TURN = Math.PI / 2

function noticeFor(side: string): string {
  return `The ${side} gable-end wall shows above the roof it should end at.`
}

function projectWith(gable: Roof, northBearing?: number): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = oneStory([mainRoof(), gable]).floors
  if (northBearing !== undefined) project.site = { northBearing }
  return project
}

function renderGableInspector(project: Project) {
  const session = createEditorSession(project)
  const graph = session.getSceneGraph()
  const nodes = singleSelectedElement([GABLE_REF], graph, BUILTIN_ELEMENT_KINDS)?.nodes ?? []
  render(
    <RoofInspector
      element={GABLE_REF}
      nodes={nodes}
      project={project}
      graph={graph}
      activeFloorId="ground"
      dispatch={vi.fn<(command: Command) => void>()}
    />,
  )
}

describe('Roof inspector gable-end wall notice', () => {
  it('names the side of a cross gable wall that shows above the main roof', () => {
    renderGableInspector(projectWith(crossGableRoof(NORTH_Y_PAST_THE_MAIN_RIDGE_MM)))

    expect(screen.getByRole('status')).toHaveTextContent(noticeFor('north'))
  })

  it('shows no notice once the gable is shortened so its walls end on the main roof', () => {
    renderGableInspector(projectWith(crossGableRoof(SHORT_NORTH_Y_MM)))

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('names the side by the compass of the site when north is turned', () => {
    const project = projectWith(
      crossGableRoof(NORTH_Y_PAST_THE_MAIN_RIDGE_MM),
      NORTH_BEARING_QUARTER_TURN,
    )

    renderGableInspector(project)

    expect(screen.getByRole('status')).toHaveTextContent(noticeFor('east'))
  })
})
