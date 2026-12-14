import {
  builtinPeriods,
  builtinStyles,
  ceilingHeight as resolveCeilingHeight,
  preferencesForUnits,
  resolveSurfacePaint,
  ROOM_ID_PREFIX,
  type Command,
  type Project,
  type RoomOverride,
  type RoomSceneNode,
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
  roomKey: string
  override: RoomOverride | undefined
  dispatch: (command: unknown) => void
}

// The old-house vocabulary editors (purpose, sub-purpose, period) for a room,
// each reading its value from the room's stored override.
function RoomMetadataEditors({ roomKey, override, dispatch }: RoomMetadataEditorsProps) {
  return (
    <section className="inspector__character">
      <SectionLabel>Character and period</SectionLabel>
      <RoomPurposeEditor roomKey={roomKey} purpose={override?.purpose} dispatch={dispatch} />
      {/* Key on the room key and sub-purpose so the editor remounts when the
          selected room changes or an undo restores a different value; the editor
          seeds its input from the sub-purpose at mount. */}
      <RoomSubPurposeEditor
        key={`${roomKey}:sub:${override?.subPurpose ?? ''}`}
        roomKey={roomKey}
        subPurpose={override?.subPurpose}
        dispatch={dispatch}
      />
      <RoomPeriodEditor roomKey={roomKey} period={override?.periodOverride} dispatch={dispatch} />
      <RoomStyleEditor roomKey={roomKey} style={override?.styleOverride} dispatch={dispatch} />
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
  roomKey: string
  project: Readonly<Project>
  dispatch: (command: unknown) => void
}

// The name and ceiling-height editors of a room.
function RoomBasicsEditors({ roomNode, roomKey, project, dispatch }: RoomBasicsEditorsProps) {
  const height = resolveCeilingHeight(roomNode)
  return (
    <>
      {/* Key on the node id and name so the editor remounts when the selected room
          changes or an undo restores a different name; the editor seeds its input
          from the effective name at mount. */}
      <RoomNameEditor
        key={`${roomNode.id}:${roomNode.name ?? ''}`}
        roomKey={roomKey}
        name={roomNode.name ?? ''}
        dispatch={dispatch}
      />
      {/* Key on the node id and resolved height so the editor remounts when the
          selected room changes or an undo restores a different height. */}
      <RoomCeilingHeightEditor
        key={`${roomNode.id}:ceiling:${height}`}
        roomKey={roomKey}
        ceilingHeight={height}
        dispatch={dispatch}
        preferences={preferencesForUnits(project.meta.units)}
      />
    </>
  )
}

export function RoomInspector({
  nodes,
  project,
  graph,
  activeFloorId,
  dispatch,
}: ElementInspectorProps) {
  const roomNode = nodeForFloor(nodes, activeFloorId) as RoomSceneNode | undefined
  if (roomNode === undefined) return null
  const roomKey = roomNode.id.slice(ROOM_ID_PREFIX.length)
  const override = project.roomOverrides?.[roomKey]
  const periodName = resolveDisplayName(builtinPeriods.entries, override?.periodOverride)
  const styleName = resolveDisplayName(builtinStyles.entries, override?.styleOverride?.styleId)
  // The vocabulary editors take a loose dispatch; each only dispatches a valid command.
  const looseDispatch = (command: unknown): void => {
    dispatch(command as Command)
  }
  return (
    <>
      <PeriodTags periodName={periodName} styleName={styleName} />
      <RoomBasicsEditors
        roomNode={roomNode}
        roomKey={roomKey}
        project={project}
        dispatch={looseDispatch}
      />
      <RoomMetadataEditors roomKey={roomKey} override={override} dispatch={looseDispatch} />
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
