import type { ReactNode } from 'react'
import {
  useActiveFloorId,
  useEditorSession,
  useSceneGraph,
  useSelectionIds,
  type EditorSession,
} from '../../bridge'
import {
  DIMENSION_NODE_PREFIX,
  elementKey,
  OPENING_NODE_PREFIX,
  ROOM_ID_PREFIX,
  selectionCenter,
  STAIR_NODE_PREFIX,
  WALL_NODE_PREFIX,
  type DimensionSceneNode,
  type FurnitureInstance,
  type Project,
  type SceneGraph,
  type Stair,
  type UnitSystem,
} from '../../core'
import { useElementEditors } from '../elements/element-editors-context'
import { useSelectedElement } from '../elements/use-selected-element'
import { SectionLabel } from '../design-system'
import './inspector.css'
import { DimensionInspector } from '../plan/dimension-inspector'
import { FurnitureInspector } from '../plan/furniture-inspector'
import { furnitureInspectorKey } from '../plan/furniture-inspector-key'
import { furnitureSelectionKey } from '../plan/selected-furniture'
import { OpeningInspector } from '../plan/opening-inspector'
import {
  floorOpenings,
  selectedOpeningContext,
  singleSelectedModelOpening,
} from '../plan/opening-inspector-context'
import { transformableEntityIds } from '../plan/selection-entities'
import { SelectionTransformPanel } from '../plan/selection-transform-panel'
import { singleSelectedDimension } from '../plan/selected-dimension'
import { StairInspector } from '../plan/stair-inspector'

// The floor the inspector edits: the active floor, falling back to the first floor
// when the active id is null or no longer names a floor in the project.
function activeFloor(project: Readonly<Project>, activeFloorId: string | null) {
  return project.floors.find((floor) => floor.id === activeFloorId) ?? project.floors[0]
}

/**
 * The single selected raw `Stair`, or null. Unlike an opening or a wall, a stair
 * lives on the project rather than a floor (it spans floors), so the selection
 * carries the namespaced scene-node id with no floor id to recover; this strips
 * `STAIR_NODE_PREFIX` and finds the raw project stair by its bare id.
 */
function singleSelectedStair(
  selectedIds: ReadonlySet<string>,
  project: Readonly<Project>,
): Stair | null {
  if (selectedIds.size !== 1) {
    return null
  }
  const [onlyId] = selectedIds
  if (onlyId === undefined || !onlyId.startsWith(STAIR_NODE_PREFIX)) {
    return null
  }
  const rawId = onlyId.slice(STAIR_NODE_PREFIX.length)
  return project.stairs.find((stair) => stair.id === rawId) ?? null
}

interface SelectedFurniture {
  floorId: string
  furniture: FurnitureInstance
}

/**
 * The single selected furniture and its floor, or null. The selection holds a
 * furniture piece under its element key; a single key is matched against each
 * floor's furniture. Mutually exclusive with a single selected wall, room,
 * opening, or dimension (each kind's ids carry a different prefix).
 */
function singleSelectedFurnitureOnAnyFloor(
  selectedIds: ReadonlySet<string>,
  project: Readonly<Project>,
): SelectedFurniture | null {
  if (selectedIds.size !== 1) {
    return null
  }
  const [onlyId] = selectedIds
  if (onlyId === undefined) {
    return null
  }
  for (const floor of project.floors) {
    const furniture = floor.furniture.find((item) => furnitureSelectionKey(item.id) === onlyId)
    if (furniture !== undefined) {
      return { floorId: floor.id, furniture }
    }
  }
  return null
}

interface SelectedDimensionInspectorProps {
  node: DimensionSceneNode
  units: UnitSystem
  session: EditorSession
}

// The selection holds the namespaced scene-node id; strip DIMENSION_NODE_PREFIX
// so the inspector edits the raw model dimension on its floor.
function SelectedDimensionInspector({ node, units, session }: SelectedDimensionInspectorProps) {
  return (
    <DimensionInspector
      floorId={node.floorId}
      dimensionId={node.id.slice(DIMENSION_NODE_PREFIX.length)}
      length={node.length}
      units={units}
      dispatch={session.dispatch}
    />
  )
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

// The selection-driven content: the opening, dimension, furniture, or stair
// editor for a single selected entity of that kind. Any other selection (walls
// and rooms are edited through their registry entries) renders nothing here; an
// empty selection shows the first-run cue or the nothing-selected hint.
function SelectionInspector({ session, graph, selectedIds }: SelectionInspectorProps) {
  const activeFloorId = useActiveFloorId()
  const project = session.getProject()
  const selectedOpening = singleSelectedModelOpening(selectedIds, project, activeFloorId)
  if (selectedOpening !== null) {
    return (
      // Key on the opening's editable values so the inspector remounts when the
      // selected opening changes or an undo restores different ones; its dimension
      // fields seed from the opening at mount and never re-read it afterwards.
      <OpeningInspector
        key={`${selectedOpening.opening.id}:${selectedOpening.opening.width}:${selectedOpening.opening.height}:${selectedOpening.opening.sillHeight}:${selectedOpening.opening.type}`}
        {...selectedOpeningContext(selectedOpening, graph)}
        units={project.meta.units}
        siblingOpenings={floorOpenings(project, selectedOpening.floorId)}
        dispatch={session.dispatch}
      />
    )
  }
  const dimensionNode = singleSelectedDimension(selectedIds, graph)
  if (dimensionNode !== null) {
    return (
      // Key on the node id so the inspector remounts when the selected dimension
      // changes, matching the opening branch above. RemoveControl also disarms
      // itself from its targetId, so this key is not the only guard against an
      // armed confirm retargeting; it covers whatever local state this subtree
      // grows later, without every future caller having to remember the keying.
      <SelectedDimensionInspector
        key={dimensionNode.id}
        node={dimensionNode}
        units={project.meta.units}
        session={session}
      />
    )
  }
  const selectedFurniture = singleSelectedFurnitureOnAnyFloor(selectedIds, project)
  if (selectedFurniture !== null) {
    return (
      // Remount when a value that a field seeds only at mount changes (see the helper).
      <FurnitureInspector
        key={furnitureInspectorKey(selectedFurniture.furniture)}
        floorId={selectedFurniture.floorId}
        furniture={selectedFurniture.furniture}
        units={project.meta.units}
        dispatch={session.dispatch}
      />
    )
  }
  const selectedStair = singleSelectedStair(selectedIds, project)
  if (selectedStair !== null) {
    return (
      // Key on the stair id and rotation so the inspector remounts when the
      // selection changes or an undo restores a different rotation; its angle
      // field seeds at mount.
      <StairInspector
        key={`${selectedStair.id}:${selectedStair.rotation}`}
        stair={selectedStair}
        dispatch={session.dispatch}
      />
    )
  }
  if (selectedIds.size > 0) {
    return null
  }
  return (
    <p className="inspector__empty">{planIsEmpty(graph) ? FIRST_RUN_CUE : NOTHING_SELECTED_HINT}</p>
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

function componentTitleFor(
  selectedIds: ReadonlySet<string>,
  graph: SceneGraph,
  project: Readonly<Project>,
): string | null {
  if (selectedIds.size !== 1) return null
  const [id] = selectedIds
  if (id === undefined) return null
  if (id.startsWith(WALL_NODE_PREFIX) || graph.walls.some((w) => w.id === id)) return 'Wall'
  if (id.startsWith(ROOM_ID_PREFIX) || graph.rooms.some((r) => r.id === id)) return 'Room'
  if (id.startsWith(DIMENSION_NODE_PREFIX)) return 'Dimension'
  if (id.startsWith(OPENING_NODE_PREFIX)) return 'Opening'
  if (id.startsWith(STAIR_NODE_PREFIX)) return 'Stair'
  if (singleSelectedFurnitureOnAnyFloor(selectedIds, project) !== null) return 'Furniture'
  return null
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
  const title = componentTitleFor(selectedIds, graph, session.getProject())
  return (
    <div className="inspector">
      <div className="inspector__header">
        <SectionLabel>Properties</SectionLabel>
        {count > 0 ? <span className="inspector__count-badge">{count} selected</span> : null}
      </div>
      {title !== null ? <h3 className="inspector__component-title">{title}</h3> : null}
      <EntrySection session={session} graph={graph}>
        <SelectionInspector session={session} graph={graph} selectedIds={selectedIds} />
      </EntrySection>
      <TransformPanel session={session} selectedIds={selectedIds} />
    </div>
  )
}
