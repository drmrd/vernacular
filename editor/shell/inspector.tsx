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
import type { ElementEditor } from '../elements/element-editor'
import { useElementEditors } from '../elements/element-editors-context'
import { useElementLabels } from '../elements/use-element-labels'
import type { SelectedElement } from '../elements/selected-element'
import { useInspectorKey } from '../elements/use-inspector-key'
import { useSelectedElement } from '../elements/use-selected-element'
import { SectionLabel } from '../design-system'
import './inspector.css'
import { FloorHeightsSection } from './floor-heights-section'
import { PeriodSection } from './period-section'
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

interface NothingSelectedContentProps {
  session: EditorSession
  graph: SceneGraph
}

function NothingSelectedContent({ session, graph }: NothingSelectedContentProps) {
  const activeFloorId = useActiveFloorId()
  const project = session.getProject()
  const floor = activeFloor(project, activeFloorId)
  return (
    <>
      {floor !== undefined && <FloorHeightsSection project={project} floor={floor} />}
      <PeriodSection project={project} floor={floor} dispatch={session.dispatch} />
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
// (walls and dimensions), about the selection center, on whichever floors they
// stand. Openings ride their host wall and rooms are derived, so neither is moved
// by the transform commands (ADR-0040); an opening-only or room-only selection
// renders nothing.
function TransformPanel({ session, selectedIds }: TransformPanelProps) {
  const entityIds = transformableEntityIds(selectedIds)
  if (entityIds.length === 0) {
    return null
  }
  return (
    <section className="inspector__transform">
      <SectionLabel>Transform</SectionLabel>
      <SelectionTransformPanel
        entityIds={entityIds}
        center={selectionCenter(session.getProject().floors, entityIds)}
        dispatch={session.dispatch}
      />
    </section>
  )
}

interface SelectedElementInspectorProps {
  session: EditorSession
  graph: SceneGraph
  selected: SelectedElement
  entry: ElementEditor
}

function SelectedElementInspector({
  session,
  graph,
  selected,
  entry,
}: SelectedElementInspectorProps) {
  const activeFloorId = useActiveFloorId()
  const inspectorKey = useInspectorKey(selected.element, graph)
  const EntryInspector = entry.Inspector
  return (
    <EntryInspector
      key={inspectorKey}
      element={selected.element}
      nodes={selected.nodes}
      project={session.getProject()}
      graph={graph}
      activeFloorId={activeFloorId}
      dispatch={session.dispatch}
    />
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
  const entry = selected === null ? undefined : editors.editor(selected.kind.id)
  if (selected === null || entry === undefined) return <>{children}</>
  return (
    <SelectedElementInspector session={session} graph={graph} selected={selected} entry={entry} />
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
        {count === 0 ? <NothingSelectedContent session={session} graph={graph} /> : null}
      </EntrySection>
      <TransformPanel session={session} selectedIds={selectedIds} />
    </div>
  )
}
