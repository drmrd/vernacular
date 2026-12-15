import { useContext } from 'react'
import { SelectionContext, type SelectionStore } from '../../../bridge'
import {
  ROOM_ID_PREFIX,
  ROOM_RECORD_ID_PREFIX,
  builtinPeriods,
  builtinStyles,
  ceilingHeight as resolveCeilingHeight,
  legacyRoomKeyOf,
  preferencesForUnits,
  resolveSurfacePaint,
  roomTarget,
  type Command,
  type Project,
  type RoomOverride,
  type RoomSceneNode,
  type RoomTarget,
  type SceneGraph,
} from '../../../core'
import { SectionLabel } from '../../design-system'
import '../../shell/inspector.css'
import { RoomCeilingHeightEditor } from '../../plan/room-ceiling-height-editor'
import { RoomFinishSection } from '../../plan/room-finish-section'
import { RoomNameEditor } from '../../plan/room-name-editor'
import { RoomPeriodEditor } from '../../plan/room-period-editor'
import { RoomPurposeEditor } from '../../plan/room-purpose-editor'
import { RoomStyleEditor } from '../../plan/room-style-editor'
import { RoomSubPurposeEditor } from '../../plan/room-sub-purpose-editor'
import type { ElementInspectorProps } from '../element-editor'
import { nodeForFloor } from '../selected-element'

// How many rooms sit on one floor. Floor and ceiling finishes are floor-scoped,
// so the finish section needs this count to warn before a room-driven edit repaints
// every room sharing that floor.
function roomsSharingFloor(rooms: readonly RoomSceneNode[], floorId: string): number {
  return rooms.filter((room) => room.floorId === floorId).length
}

interface PeriodTagsProps {
  periodName: string | undefined
  styleName: string | undefined
}

export function PeriodTags({ periodName, styleName }: PeriodTagsProps) {
  if (periodName === undefined && styleName === undefined) return null
  return (
    <ul className="inspector__period-tags">
      {periodName !== undefined ? <li className="inspector__period-tag">{periodName}</li> : null}
      {styleName !== undefined ? <li className="inspector__period-tag">{styleName}</li> : null}
    </ul>
  )
}

interface RoomMetadataEditorsProps {
  target: RoomTarget
  fields: RoomOverride | undefined
  dispatch: (command: Command) => void
}

// The old-house vocabulary editors (purpose, sub-purpose, period) for a room,
// each reading its value from the room's record.
function RoomMetadataEditors({ target, fields, dispatch }: RoomMetadataEditorsProps) {
  return (
    <section className="inspector__character">
      <SectionLabel>Character and period</SectionLabel>
      <RoomPurposeEditor target={target} purpose={fields?.purpose} dispatch={dispatch} />
      {/* Key on the room id and sub-purpose so the editor remounts when the
          selected room changes or an undo restores a different value; the editor
          seeds its input from the sub-purpose at mount. */}
      <RoomSubPurposeEditor
        key={`${target.roomId}:sub:${fields?.subPurpose ?? ''}`}
        target={target}
        subPurpose={fields?.subPurpose}
        dispatch={dispatch}
      />
      <RoomPeriodEditor target={target} period={fields?.periodOverride} dispatch={dispatch} />
      <RoomStyleEditor target={target} style={fields?.styleOverride} dispatch={dispatch} />
    </section>
  )
}

// Resolve a registry entry's English display name from its key, tolerating a
// missing key (no override set) or an entry that lacks an 'en-US' label.
function resolveDisplayName(
  entries: Readonly<Record<string, { displayName?: Record<string, string> }>>,
  key: string | undefined,
): string | undefined {
  return key ? entries[key]?.displayName?.['en-US'] : undefined
}

interface RoomBasicsEditorsProps {
  roomNode: RoomSceneNode
  target: RoomTarget
  fields: RoomOverride | undefined
  project: Readonly<Project>
  dispatch: (command: Command) => void
}

// The name and ceiling-height editors of a room.
function RoomBasicsEditors({
  roomNode,
  target,
  fields,
  project,
  dispatch,
}: RoomBasicsEditorsProps) {
  const height = fields?.ceilingHeight ?? resolveCeilingHeight(roomNode)
  return (
    <>
      {/* Key on the node id and name so the editor remounts when the selected room
          changes or an undo restores a different name; the editor seeds its input
          from the effective name at mount. */}
      <RoomNameEditor
        key={`${roomNode.id}:${roomNode.name ?? ''}`}
        target={target}
        name={roomNode.name ?? ''}
        dispatch={dispatch}
      />
      {/* Key on the node id and resolved height so the editor remounts when the
          selected room changes or an undo restores a different height. */}
      <RoomCeilingHeightEditor
        key={`${roomNode.id}:ceiling:${height}`}
        target={target}
        ceilingHeight={height}
        dispatch={dispatch}
        preferences={preferencesForUnits(project.meta.units)}
      />
    </>
  )
}

// Giving a room its first record changes the room's id to the record's, so the selection moves to
// the new id to keep the room selected.
function dispatchKeepingSelection(
  selection: SelectionStore | null,
  target: RoomTarget,
  dispatch: (command: Command) => void,
): (command: Command) => void {
  const recordRoomId = ROOM_RECORD_ID_PREFIX + target.recordId
  return (command) => {
    dispatch(command)
    if (target.roomId === recordRoomId) return
    selection?.setSelection([{ kind: 'room', id: recordRoomId.slice(ROOM_ID_PREFIX.length) }])
  }
}

// The room's fields: its record's, or, for a room without one, the transitional room override.
function roomFieldsOf(
  project: Readonly<Project>,
  graph: SceneGraph,
  roomNode: RoomSceneNode,
): RoomOverride | undefined {
  const record = project.roomRecords?.find((candidate) => candidate.id === roomNode.recordId)
  if (record !== undefined) return record
  const legacyKey = legacyRoomKeyOf(graph, roomNode)
  return legacyKey === undefined ? undefined : project.roomOverrides?.[legacyKey]
}

export function RoomInspector({
  nodes,
  project,
  graph,
  activeFloorId,
  dispatch,
}: ElementInspectorProps) {
  const selection = useContext(SelectionContext)
  const roomNode = nodeForFloor(nodes, activeFloorId) as RoomSceneNode | undefined
  if (roomNode === undefined) return null
  const target = roomTarget(roomNode)
  const roomDispatch = dispatchKeepingSelection(selection, target, dispatch)
  const fields = roomFieldsOf(project, graph, roomNode)
  const periodName = resolveDisplayName(builtinPeriods.entries, fields?.periodOverride)
  const styleName = resolveDisplayName(builtinStyles.entries, fields?.styleOverride?.styleId)
  return (
    <>
      <PeriodTags periodName={periodName} styleName={styleName} />
      <RoomBasicsEditors
        roomNode={roomNode}
        target={target}
        fields={fields}
        project={project}
        dispatch={roomDispatch}
      />
      <RoomMetadataEditors target={target} fields={fields} dispatch={roomDispatch} />
      <RoomFinishSection
        floorId={roomNode.floorId}
        treatmentFor={(ref) => resolveSurfacePaint(project, ref)}
        recent={[]}
        dispatch={dispatch}
        roomsOnFloor={roomsSharingFloor(graph.rooms, roomNode.floorId)}
      />
    </>
  )
}
