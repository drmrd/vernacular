import {
  builtinStyles,
  ceilingHeight as resolveCeilingHeight,
  isDatedPeriod,
  ownSurfacePaint,
  periodName,
  preferencesForUnits,
  resolvePeriod,
  resolveSurfacePaint,
  roomTarget,
  type PeriodId,
  type ProjectCommand,
  type Project,
  type RoomOverride,
  type RoomSceneNode,
  type RoomTarget,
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
  inheritedPeriod: PeriodId
  dispatch: (command: ProjectCommand) => void
}

// The old-house vocabulary editors (purpose, sub-purpose, period) for a room,
// each reading its value from the room's record.
function RoomMetadataEditors({
  target,
  fields,
  inheritedPeriod,
  dispatch,
}: RoomMetadataEditorsProps) {
  return (
    <section className="inspector__character">
      <SectionLabel>Character and period</SectionLabel>
      <RoomPurposeEditor target={target} purpose={fields?.purpose} dispatch={dispatch} />
      <RoomSubPurposeEditor target={target} subPurpose={fields?.subPurpose} dispatch={dispatch} />
      <RoomPeriodEditor
        target={target}
        period={fields?.periodOverride}
        inherited={inheritedPeriod}
        dispatch={dispatch}
      />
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
  project: Readonly<Project>
  dispatch: (command: ProjectCommand) => void
}

// The name and ceiling-height editors of a room. They have no key: both follow their values, and the
// id of a room can change while one of them is edited.
function RoomBasicsEditors({ roomNode, target, project, dispatch }: RoomBasicsEditorsProps) {
  return (
    <>
      <RoomNameEditor target={target} name={roomNode.name ?? ''} dispatch={dispatch} />
      <RoomCeilingHeightEditor
        target={target}
        ceilingHeight={resolveCeilingHeight(roomNode)}
        dispatch={dispatch}
        preferences={preferencesForUnits(project.meta.units)}
      />
    </>
  )
}

function roomFieldsOf(
  project: Readonly<Project>,
  roomNode: RoomSceneNode,
): RoomOverride | undefined {
  return project.roomRecords?.find((candidate) => candidate.id === roomNode.recordId)
}

export function RoomInspector({ nodes, project, activeFloorId, dispatch }: ElementInspectorProps) {
  const roomNode = nodeForFloor(nodes, activeFloorId) as RoomSceneNode | undefined
  if (roomNode === undefined) return null
  const target = roomTarget(roomNode)
  const fields = roomFieldsOf(project, roomNode)
  const period = fields?.periodOverride
  const periodTag = period !== undefined && isDatedPeriod(period) ? periodName(period) : undefined
  const styleName = resolveDisplayName(builtinStyles.entries, fields?.styleOverride?.styleId)
  return (
    <>
      <PeriodTags periodName={periodTag} styleName={styleName} />
      <RoomBasicsEditors
        roomNode={roomNode}
        target={target}
        project={project}
        dispatch={dispatch}
      />
      <RoomMetadataEditors
        target={target}
        fields={fields}
        inheritedPeriod={resolvePeriod(project, roomNode.floorId)}
        dispatch={dispatch}
      />
      <RoomFinishSection
        room={roomNode}
        treatmentFor={(ref) => resolveSurfacePaint(project, ref)}
        ownTreatmentFor={(ref) => ownSurfacePaint(project, ref)}
        recent={[]}
        dispatch={dispatch}
      />
    </>
  )
}
