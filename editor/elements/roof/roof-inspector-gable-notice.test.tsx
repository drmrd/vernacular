import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import {
  BUILTIN_ELEMENT_KINDS,
  ROOF_KIND_ID,
  createEmptyProject,
  type Project,
  type Roof,
  type ProjectCommand,
} from '../../../core'
import {
  crossGableRoof,
  mainRoof,
  oneStory,
  roofOfCorners,
} from '../../../core/roof/joined-roof-samples-test-support'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../../bridge'
import { createEditorSession } from '../../../session/testing'
import { singleSelectedElement } from '../selected-element'
import { RoofInspector } from './roof-inspector'

afterEach(cleanup)

const GABLE_REF = { kind: ROOF_KIND_ID, id: 'roof-gable' }
const NORTH_Y_PAST_THE_MAIN_RIDGE_MM = 5000
const NORTH_BEARING_QUARTER_TURN = Math.PI / 2

const SOUTH_Y_ON_THE_MAIN_SLOPE_MM = 1000

function gableWithBothWallsAboveTheMainRoof(): Roof {
  return roofOfCorners('roof-gable', [
    { point: { x: 3000, y: SOUTH_Y_ON_THE_MAIN_SLOPE_MM }, kind: 'gable' },
    { point: { x: 7000, y: SOUTH_Y_ON_THE_MAIN_SLOPE_MM }, kind: 'eave' },
    { point: { x: 7000, y: NORTH_Y_PAST_THE_MAIN_RIDGE_MM }, kind: 'gable' },
    { point: { x: 3000, y: NORTH_Y_PAST_THE_MAIN_RIDGE_MM }, kind: 'eave' },
  ])
}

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
    <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
      <RoofInspector
        element={GABLE_REF}
        nodes={nodes}
        project={project}
        graph={graph}
        activeFloorId="ground"
        dispatch={vi.fn<(command: ProjectCommand) => void>()}
      />
    </SurfaceSelectionProvider>,
  )
}

describe('Roof inspector gable-end wall notice', () => {
  it('names the side of a cross gable wall that shows above the main roof', () => {
    renderGableInspector(projectWith(crossGableRoof(NORTH_Y_PAST_THE_MAIN_RIDGE_MM)))

    expect(screen.getByRole('status')).toHaveTextContent(noticeFor('north'))
  })

  it('shows no notice once the gable is shortened so its walls end on the main roof', () => {
    renderGableInspector(projectWith(crossGableRoof()))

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

  it('shows one notice for each gable-end wall above the main roof', () => {
    renderGableInspector(projectWith(gableWithBothWallsAboveTheMainRoof()))

    const notices = screen.getAllByRole('status').map((notice) => notice.textContent)
    expect(notices).toEqual([noticeFor('south'), noticeFor('north')])
  })
})
