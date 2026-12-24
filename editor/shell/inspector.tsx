import type { ReactNode } from 'react'
import {
  useActiveFloorId,
  useEditorSession,
  useSceneGraph,
  useSelectedElements,
  useSelectionIds,
  type EditorSession,
} from '../../bridge'
import { elementKey, selectionCenter, type Project, type SceneGraph } from '../../core'
import { useElementEditors } from '../elements/element-editors-context'
import { useElementLabels } from '../elements/use-element-labels'
import { useSelectedElement } from '../elements/use-selected-element'
import { SectionLabel } from '../design-system'
import './inspector.css'
import { FloorHeightsSection } from './floor-heights-section'
import { transformableEntityIds } from '../plan/selection-entities'
import { SelectionTransformPanel } from '../plan/selection-transform-panel'

// The floor the inspector edits: the active floor, falling back to the first floor
// when the active id is null or no longer names a floor in the project.
function activeFloor(project: Readonly<Project>, activeFloorId: string | null) {
  return project.floors.find((floor) => floor.id === activeFloorId) ?? project.floors[0]
}

// The empty-state copy: a first-run cue when the plan has no geometry, otherwise
// the quiet "nothing selected" hint once there is something to pick.
const FIRST_RUN_CUE = 'Draw your first wall to get started'
const NOTHING_SELECTED_HINT = 'Nothing selected yet'

// A plan is empty when it has no geometry of any kind to select.
function planIsEmpty(graph: SceneGraph): boolean {
  return (
    graph.walls.length === 0 &&
    graph.rooms.length === 0 &&
    graph.openings.length === 0 &&
    graph.dimensions.length === 0 &&
    graph.furniture.length === 0 &&
    graph.stairs.length === 0
  )
}

interface SelectionInspectorProps {
  session: EditorSession
  graph: SceneGraph
  selectedIds: ReadonlySet<string>
}

// The selection-driven content: any non-empty selection renders nothing here (each kind is
// edited through its registry entry); an empty selection shows the heights of the active floor,
// then the first-run cue or the nothing-selected hint.
function SelectionInspector({ session, graph, selectedIds }: SelectionInspectorProps) {
  const activeFloorId = useActiveFloorId()
  if (selectedIds.size > 0) {
    return null
  }
  const project = session.getProject()
  const floor = activeFloor(project, activeFloorId)
  return (
    <>
      {floor !== undefined && (
        <FloorHeightsSection key={floor.id} project={project} floor={floor} />
      )}
      <p className="inspector__empty">
        {planIsEmpty(graph) ? FIRST_RUN_CUE : NOTHING_SELECTED_HINT}
      </p>
    </>
  )
}

interface TransformPanelProps {
  session: EditorSession
  selectedIds: ReadonlySet<string>
}

// The rotate controls for any non-empty selection of transformable entities
// (walls and dimensions), about the selection center. Openings ride their
// host wall and rooms are derived, so neither is moved by the transform
// commands (ADR-0040); an opening-only or room-only selection renders nothing.
function TransformPanel({ session, selectedIds }: TransformPanelProps) {
  const activeFloorId = useActiveFloorId()
  const floor = activeFloor(session.getProject(), activeFloorId)
  const entityIds = transformableEntityIds(selectedIds)
  if (floor === undefined || entityIds.length === 0) {
    return null
  }
  return (
    <section className="inspector__transform">
      <SectionLabel>Transform</SectionLabel>
      <SelectionTransformPanel
        floorId={floor.id}
        entityIds={entityIds}
        center={selectionCenter(floor, entityIds)}
        dispatch={session.dispatch}
      />
    </section>
  )
}

function EntrySection({
  session,
  graph,
  children,
}: {
  session: EditorSession
  graph: SceneGraph
  children: ReactNode
}) {
  const selected = useSelectedElement(graph)
  const editors = useElementEditors()
  const activeFloorId = useActiveFloorId()
  const entry = selected === null ? undefined : editors.editor(selected.kind.id)
  if (selected === null || entry === undefined) return <>{children}</>
  const EntryInspector = entry.Inspector
  return (
    <EntryInspector
      key={elementKey(selected.element)}
      element={selected.element}
      nodes={selected.nodes}
      project={session.getProject()}
      graph={graph}
      activeFloorId={activeFloorId}
      dispatch={session.dispatch}
    />
  )
}

export function Inspector() {
  const session = useEditorSession()
  const graph = useSceneGraph()
  const selectedIds = useSelectionIds()
  const count = selectedIds.size
  const selectedElements = useSelectedElements()
  const labels = useElementLabels(graph)
  const [onlyElement] = selectedElements
  const title =
    selectedElements.length === 1 && onlyElement !== undefined
      ? labels.get(elementKey(onlyElement))
      : undefined
  return (
    <div className="inspector">
      <div className="inspector__header">
        <SectionLabel>Properties</SectionLabel>
        {count > 0 ? <span className="inspector__count-badge">{count} selected</span> : null}
      </div>
      {title !== undefined ? <h3 className="inspector__component-title">{title}</h3> : null}
      <EntrySection session={session} graph={graph}>
        <SelectionInspector session={session} graph={graph} selectedIds={selectedIds} />
      </EntrySection>
      <TransformPanel session={session} selectedIds={selectedIds} />
    </div>
  )
}
