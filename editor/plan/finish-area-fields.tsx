import { useState } from 'react'
import type { FinishRegion, UnitPreferences, WallFaceId } from '../../core'
import type { Band, Outline } from '../paint/finish-area-shapes'
import { faceKey } from './face-runs'
import { FinishAreaDiagram, type FinishAreaDiagramProps } from './finish-area-diagram'
import { FinishAreaOutline } from './finish-area-outline'
import { FinishAreaParts, type FinishAreaPartsProps } from './finish-area-parts'
import { FinishAreaWalls, type NamedWall } from './finish-area-walls'
import { NameField } from './name-field'
import { HeightField } from './place-fields'
import type { LiveEntryEdit } from './use-live-entry'

export interface FinishAreaFieldsProps
  extends
    Pick<FinishAreaPartsProps, 'problems' | 'shapes' | 'startFace' | 'focusAfterChange'>,
    Pick<FinishAreaDiagramProps, 'backdropOf'> {
  region: FinishRegion
  /** The walls of the scope in order. */
  walls: readonly NamedWall[]
  preferences: UnitPreferences
  /** What a height from the bottom and from the top of the scope reads as. */
  words: { bottom: string; top: string }
  /** The height of the scope. Without it, a height that is measured from elsewhere keeps its number
   *  and not its place. */
  scopeHeightMm?: number | undefined
  /** Ends the change that `onUpdate` opened, for an owner that records a typed height as one undo
   *  step. Without it, each update stands. */
  edit?: LiveEntryEdit
  onUpdate: (id: string, changes: Partial<Pick<FinishRegion, 'name' | 'parts'>>) => void
  /** The pointer or the focus is on a wall of the list, or has left it. */
  onPointAtWall: (face: WallFaceId | null) => void
}

const ENDS_NOTHING: LiveEntryEdit = {
  commit: () => ({ status: 'unchanged' }),
  cancel: () => {},
}

const BAND_EDGES = [
  { edge: 'bottom', label: 'From' },
  { edge: 'top', label: 'To' },
] as const

interface BandFieldsProps extends Pick<
  FinishAreaFieldsProps,
  'walls' | 'preferences' | 'words' | 'scopeHeightMm' | 'onPointAtWall'
> {
  band: Band
  edit: LiveEntryEdit
  /** Takes the band while a length of it is typed. */
  onType: (band: Band) => void
  onChange: (band: Band) => void
}

function BandFields({ band, walls, onPointAtWall, ...props }: BandFieldsProps) {
  const { onType: typeBand, onChange: changeBand, ...heights } = props
  const onType = (changes: Partial<Band>): void => typeBand({ ...band, ...changes })
  const onChange = (changes: Partial<Band>): void => changeBand({ ...band, ...changes })
  return (
    <>
      {BAND_EDGES.map(({ edge, label }) => (
        <HeightField
          {...heights}
          key={edge}
          label={label}
          measure={band[edge]}
          onType={(height) => onType({ [edge]: height })}
          onChange={(height) => onChange({ [edge]: height })}
        />
      ))}
      <FinishAreaWalls
        run={band.run}
        walls={walls}
        preferences={heights.preferences}
        edit={heights.edit}
        onType={(run) => onType({ run })}
        onChange={(run) => onChange({ run })}
        onPointAtWall={onPointAtWall}
      />
    </>
  )
}

interface WallPartFieldsProps extends Omit<
  FinishAreaFieldsProps,
  'region' | 'problems' | 'shapes' | 'onUpdate'
> {
  part: Band | Outline
  edit: LiveEntryEdit
  /** Takes the part while a length of it is typed. */
  onType: (part: Band | Outline) => void
  onChange: (part: Band | Outline) => void
}

/** The fields of a part on the walls, and its diagram. */
function WallPartFields({
  part,
  startFace,
  focusAfterChange,
  backdropOf,
  onPointAtWall,
  ...fields
}: WallPartFieldsProps) {
  return (
    <>
      {part.kind === 'band' ? (
        <BandFields {...{ ...fields, onPointAtWall }} band={part} />
      ) : (
        <FinishAreaOutline {...{ ...fields, focusAfterChange }} outline={part} />
      )}
      {/* A click on another wall opens the diagram on that wall. */}
      <FinishAreaDiagram
        {...{ ...fields, part, startFace, backdropOf }}
        key={startFace && faceKey(startFace)}
      />
    </>
  )
}

interface PartFieldsProps extends Omit<FinishAreaFieldsProps, 'edit' | 'onUpdate'> {
  edit: LiveEntryEdit
  /** Takes the parts while a length of one is typed. */
  onType: (parts: FinishRegion['parts']) => void
  onChange: (parts: FinishRegion['parts']) => void
}

/** The parts of an area, and the fields of the chosen one. */
function PartFields({ region, problems, shapes, onType, onChange, ...fields }: PartFieldsProps) {
  const { parts } = region
  const { walls, startFace, focusAfterChange } = fields
  const [lastChosen, setLastChosen] = useState(0)
  // An undo can take the chosen part away.
  const chosen = Math.min(lastChosen, parts.length - 1)
  const part = parts[chosen]
  const withPart = (next: Band | Outline): FinishRegion['parts'] =>
    parts.map((other) => (other === part ? next : other))
  return (
    <>
      <FinishAreaParts
        {...{ region, chosen, problems, shapes, walls, startFace, focusAfterChange, onChange }}
        onChoose={setLastChosen}
      />
      {(part?.kind === 'band' || part?.kind === 'outline') && (
        <WallPartFields
          {...{ ...fields, part }}
          key={chosen}
          onType={(next) => onType(withPart(next))}
          onChange={(next) => onChange(withPart(next))}
        />
      )}
    </>
  )
}

/** The name of an area and the fields of its parts. */
export function FinishAreaFields({
  region,
  edit = ENDS_NOTHING,
  onUpdate,
  ...fields
}: FinishAreaFieldsProps) {
  const { id, name = '' } = region
  const update = (changes: Parameters<typeof onUpdate>[1]): void => {
    onUpdate(id, changes)
    edit.commit()
  }
  return (
    <>
      <NameField
        inputId={`finish-area-name-${id}`}
        name={name}
        onCommit={(typed) => update({ name: typed })}
      />
      <PartFields
        {...{ ...fields, region, edit }}
        onType={(parts) => onUpdate(id, { parts })}
        onChange={(parts) => update({ parts })}
      />
    </>
  )
}
