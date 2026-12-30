import { useId } from 'react'
import { isSameFace, type CeilingPoint, type UnitPreferences, type WallFaceId } from '../../core'
import { CLADDING_FIELD_UNITS } from '../paint/cladding-field-units'
import type { CeilingBackdrop, CeilingPlan } from '../paint/ceiling-plan'
import { Button } from '../design-system'
import { CeilingDiagram } from './ceiling-diagram'
import {
  lineEndsOf,
  type CeilingBand,
  type CeilingOutline,
  type CeilingPart,
  type CeilingSide,
} from './ceiling-diagram-geometry'
import { seenAlong, storedAlong, type SeenAlong } from './face-side-words'
import { FinishAreaWalls, type NamedWall } from './finish-area-walls'
import { LengthField } from './length-field'
import { OneWallField } from './one-wall-field'
import { AlongField } from './place-fields'
import type { LiveEntryEdit } from './use-live-entry'
import './finish-areas-section.css'

interface PartFieldsProps<Part> {
  part: Part
  /** The walls of the room in order. */
  walls: readonly NamedWall[]
  preferences: UnitPreferences
  edit: LiveEntryEdit
  /** Takes the part while a length of it is typed. */
  onType: (part: Part) => void
  onChange: (part: Part) => void
  onPointAtWall: (face: WallFaceId | null) => void
}

interface DistanceFieldProps extends Pick<PartFieldsProps<never>, 'preferences' | 'edit'> {
  label: string
  valueMm: number
  onType: (mm: number) => void
}

/** A distance from a wall into the room. */
function DistanceField({ label, valueMm, preferences, edit, onType }: DistanceFieldProps) {
  return (
    <LengthField
      inputId={useId()}
      {...{ label, valueMm, preferences }}
      startUnits={CLADDING_FIELD_UNITS}
      liveEdit={edit}
      onCommitMm={onType}
    />
  )
}

function BandFields({ part, walls, onType, onChange, ...fields }: PartFieldsProps<CeilingBand>) {
  const { preferences, edit, onPointAtWall } = fields
  return (
    <>
      <FinishAreaWalls
        run={part.run}
        {...{ walls, preferences, edit, onPointAtWall }}
        onType={(run) => onType({ ...part, run })}
        onChange={(run) => onChange({ ...part, run })}
      />
      <DistanceField
        label="Depth"
        valueMm={part.depthMm}
        {...{ preferences, edit }}
        onType={(depthMm) => onType({ ...part, depthMm })}
      />
    </>
  )
}

interface PointFieldsProps extends Pick<
  PartFieldsProps<CeilingPoint>,
  'walls' | 'preferences' | 'edit' | 'onType' | 'onChange'
> {
  /** What the point is called, such as "Corner 1". */
  name: string
  point: CeilingPoint
}

/** The point on another wall, at the distance along it that a person who faces the wall sees. */
function onWall({ side, ...point }: CeilingPoint, { face }: NamedWall): CeilingPoint {
  return { ...point, ...face, along: storedAlong(face.side, seenAlong(side, point.along)) }
}

/** The wall that a point of a ceiling is measured from, and its distance along the wall. */
function PointFields({ name, point, walls, onType, onChange, ...field }: PointFieldsProps) {
  const wall = walls.find(({ face }) => isSameFace(face, point))
  const withAlong = (along: SeenAlong): CeilingPoint => ({
    ...point,
    along: storedAlong(point.side, along),
  })
  return (
    <>
      <OneWallField
        label={`${name}, wall`}
        {...{ wall, walls }}
        onChoose={(chosen) => onChange(onWall(point, chosen))}
      />
      {wall && (
        <AlongField
          {...field}
          namesOrigin
          label={`${name} on ${wall.name}`}
          measure={seenAlong(point.side, point.along)}
          lengthMm={wall.lengthMm}
          onType={(along) => onType(withAlong(along))}
          onChange={(along) => onChange(withAlong(along))}
        />
      )}
    </>
  )
}

const LINE_END_NAMES = ['First end', 'Second end']

/** The ends of the line across a ceiling, and the switch to the ceiling on its other side. */
function LineFields({ part, onType, onChange, ...fields }: PartFieldsProps<CeilingSide>) {
  const { walls, preferences, edit } = fields
  const turned = part.lines.map(({ from, to }) => ({ from: to, to: from }))
  return (
    <>
      {lineEndsOf(part).map(({ id, point, withPoint }, index) => (
        <PointFields
          key={id}
          name={LINE_END_NAMES[index % LINE_END_NAMES.length] ?? ''}
          {...{ point, walls, preferences, edit }}
          onType={(next) => onType(withPoint(next))}
          onChange={(next) => onChange(withPoint(next))}
        />
      ))}
      <div className="finish-areas__row">
        <Button onClick={() => onChange({ ...part, lines: turned })}>Other side</Button>
      </div>
    </>
  )
}

interface CornerRowProps extends Omit<PointFieldsProps, 'name'> {
  index: number
}

/** The wall of one corner, its distance along the wall, and its distance from it. */
function CornerRow({ index, ...fields }: CornerRowProps) {
  const { point, walls, preferences, edit, onType } = fields
  const name = `Corner ${index + 1}`
  const wall = walls.find(({ face }) => isSameFace(face, point))
  return (
    <tr>
      <th scope="row">{index + 1}</th>
      <td>
        <PointFields {...fields} name={name} />
        {wall && (
          <DistanceField
            label={`${name}, from ${wall.name}`}
            valueMm={point.inMm ?? 0}
            {...{ preferences, edit }}
            onType={(inMm) => onType({ ...point, inMm })}
          />
        )}
      </td>
    </tr>
  )
}

function OutlineFields({ part, onType, onChange, ...fields }: PartFieldsProps<CeilingOutline>) {
  const { walls, preferences, edit } = fields
  const withCorner = (index: number, corner: CeilingPoint): CeilingOutline => ({
    ...part,
    corners: part.corners.map((other, place) => (place === index ? corner : other)),
  })
  return (
    <table className="finish-areas__corners" aria-label="Corners">
      <tbody>
        {part.corners.map((point, index) => (
          <CornerRow
            key={index}
            {...{ index, point, walls, preferences, edit }}
            onType={(next) => onType(withCorner(index, next))}
            onChange={(next) => onChange(withCorner(index, next))}
          />
        ))}
      </tbody>
    </table>
  )
}

interface CeilingPartFieldsProps extends PartFieldsProps<CeilingPart> {
  ceiling?: CeilingPlan | undefined
  /** What the diagram of the ceiling shows. Without it, there is no diagram. */
  ceilingBackdrop?: CeilingBackdrop | undefined
}

/** The fields of a part on the ceiling, and its diagram. */
export function CeilingPartFields(props: CeilingPartFieldsProps) {
  const { part, ceiling, ceilingBackdrop: backdrop, ...rest } = props
  const { walls, preferences, edit, onType, onChange, onPointAtWall } = rest
  const fields = { walls, preferences, edit, onType, onChange, onPointAtWall }
  return (
    <>
      {part.kind === 'ceiling-band' && <BandFields {...fields} part={part} />}
      {part.kind === 'ceiling-side' && <LineFields {...fields} part={part} />}
      {part.kind === 'ceiling-outline' && <OutlineFields {...fields} part={part} />}
      {ceiling && backdrop && (
        <CeilingDiagram {...{ part, ceiling, backdrop, preferences, onChange }} />
      )}
    </>
  )
}
