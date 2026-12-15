import { useState } from 'react'
import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  createUnderlay,
  createWall,
  deriveRooms,
  placeFurniture,
  removeRoof,
  ROOF_KIND_ID,
  ROOM_RECORD_ID_PREFIX,
  UNDERLAY_KIND_ID,
  type Project,
} from '../../core'
import { buildChimneyRoofProject } from '../../bridge/react/roof-harness-fixtures'
import { createElementEditorRegistry, type ElementInspectorProps } from '../elements/element-editor'
import { testElementEditor } from '../elements/element-editor-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { buildFurniture } from '../plan/furniture-inspector-test-support'
import { renderInspector, renderInspectorOn } from './inspector-test-support'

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

const TITLE = { level: 3 } as const
const SQUARE_SIDE_MM = 1000

function squareRoom() {
  const walls = [
    createWall({ x: 0, y: 0 }, { x: SQUARE_SIDE_MM, y: 0 }),
    createWall({ x: SQUARE_SIDE_MM, y: 0 }, { x: SQUARE_SIDE_MM, y: SQUARE_SIDE_MM }),
    createWall({ x: SQUARE_SIDE_MM, y: SQUARE_SIDE_MM }, { x: 0, y: SQUARE_SIDE_MM }),
    createWall({ x: 0, y: SQUARE_SIDE_MM }, { x: 0, y: 0 }),
  ]
  const [room] = deriveRooms(walls)
  if (room === undefined) throw new Error('expected the closed wall loop to derive one room')
  return { walls, room }
}

describe('Inspector title of the one selected element', () => {
  it('titles a selected wall with its label', () => {
    const wall = createWall({ x: 0, y: 0 }, { x: SQUARE_SIDE_MM, y: 0 }, { id: 'w1' })
    const { selection } = renderInspector({ walls: [wall] })
    act(() => {
      selection.select(elementRefOf('wall:w1'))
    })

    expect(screen.getByRole('heading', { ...TITLE, name: 'Wall 1' })).toBeInTheDocument()
  })

  it('titles a named room with its room label carrying the name', () => {
    const { walls, room } = squareRoom()
    const record = {
      id: 'kitchen',
      floorId: 'g',
      boundary: room.wallIds.map((wallId) => ({ wallId })),
      name: 'Kitchen',
    }
    const { selection } = renderInspector({ walls, roomRecords: [record] })
    act(() => {
      selection.select(elementRefOf(ROOM_RECORD_ID_PREFIX + record.id))
    })

    expect(screen.getByRole('heading', { ...TITLE, name: 'Room Kitchen' })).toBeInTheDocument()
  })

  it('titles a piece of furniture with its name', () => {
    const { selection, session } = renderInspector()
    act(() => {
      session.dispatch(placeFurniture('g', buildFurniture({ id: 'f1', name: 'Settee' })))
      selection.select(elementRefOf('furniture:f1'))
    })

    expect(screen.getByRole('heading', { ...TITLE, name: 'Settee' })).toBeInTheDocument()
  })

  it('titles a selected roof with its label, though no entry shows a section for it', () => {
    const { selection } = renderInspectorOn(buildChimneyRoofProject(), {
      editors: createElementEditorRegistry([]),
    })
    act(() => {
      selection.select(ROOF_REF)
    })

    expect(screen.getByRole('heading', { ...TITLE, name: 'Roof 1' })).toBeInTheDocument()
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('shows no title for two selected elements', () => {
    const first = createWall({ x: 0, y: 0 }, { x: SQUARE_SIDE_MM, y: 0 }, { id: 'w1' })
    const second = createWall({ x: 0, y: 0 }, { x: 0, y: SQUARE_SIDE_MM }, { id: 'w2' })
    const { selection } = renderInspector({ walls: [first, second] })
    act(() => {
      selection.setSelection(['wall:w1', 'wall:w2'].map(elementRefOf))
    })

    expect(screen.getByText('2 selected')).toBeInTheDocument()
    expect(screen.queryByRole('heading', TITLE)).not.toBeInTheDocument()
  })

  it('shows no title for a selected key whose element is not in the document', () => {
    const { selection } = renderInspector()
    act(() => {
      selection.select(elementRefOf('wall:gone'))
    })

    expect(screen.getByText('1 selected')).toBeInTheDocument()
    expect(screen.queryByRole('heading', TITLE)).not.toBeInTheDocument()
  })
})
