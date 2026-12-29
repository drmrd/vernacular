import {
  isSameFace,
  type AlongRef,
  type HeightRef,
  type OutlineCorner,
  type UnitPreferences,
} from '../../core'
import { Button } from '../design-system'
import type { Outline } from '../paint/finish-area-shapes'
import { withCornerAtEnd } from './face-anchors'
import { FEWEST_CORNERS } from './face-diagram-geometry'
import { seenAlong, storedAlong } from './face-side-words'
import type { NamedWall } from './finish-area-walls'
import { OneWallField } from './one-wall-field'
import { AlongField, HeightField } from './place-fields'
import type { LiveEntryEdit } from './use-live-entry'
import './finish-areas-section.css'

interface FinishAreaOutlineProps {
  outline: Outline
  /** The walls of the scope in order. */
  walls: readonly NamedWall[]
  preferences: UnitPreferences
  /** What a height from the bottom and from the top of the scope reads as. */
  words: { bottom: string; top: string }
  scopeHeightMm?: number | undefined
  edit: LiveEntryEdit
  /** Takes the outline while a length of it is typed. */
  onType: (outline: Outline) => void
  onChange: (outline: Outline) => void
  /** Gives the focus to the first of these controls that is there once the corners have changed. */
  focusAfterChange: (controls: readonly string[]) => void
}

const OPPOSITE = {
  start: 'end',
  end: 'start',
  bottom: 'top',
  top: 'bottom',
  center: 'center',
} as const

/** The same distance from the opposite end. From the middle, it goes the opposite way. */
function opposite<Place extends AlongRef | HeightRef>({ from, mm }: Place): Place {
  return { from: OPPOSITE[from], mm: from === 'center' ? 0 - mm : mm } as Place
}

const mirrored = ({ along, up }: OutlineCorner): OutlineCorner => ({ along: opposite(along), up })
const flipped = ({ along, up }: OutlineCorner): OutlineCorner => ({ along, up: opposite(up) })

/** The outline on another wall, as a person who faces it sees it. */
function onWall({ corners, ...outline }: Outline, { face }: NamedWall): Outline {
  const isTurned = face.side !== outline.side
  return { ...outline, ...face, corners: isTurned ? corners.map(mirrored) : corners }
}

const ADD_CORNER_CONTROL = 'add corner'

/** A button, because a text field would keep the undo keys from the plan. */
const removeCornerControl = (index: number): string => `remove corner ${index}`

interface CornerRowProps extends Pick<
  FinishAreaOutlineProps,
  'preferences' | 'words' | 'scopeHeightMm' | 'edit'
> {
  index: number
  corner: OutlineCorner
  /** The wall that the outline is on. */
  wall: NamedWall
  onType: (corner: OutlineCorner) => void
  onChange: (corner: OutlineCorner) => void
  /** Absent when the outline cannot spare the corner. */
  onRemove: (() => void) | undefined
}

/** The place of one corner along its wall and above the floor. */
function CornerRow({ index, corner, wall, onType, onChange, onRemove, ...props }: CornerRowProps) {
  const { words, scopeHeightMm, ...field } = props
  const { side } = wall.face
  const name = `Corner ${index + 1}`
  return (
    <tr>
      <th scope="row">{index + 1}</th>
      <td>
        <AlongField
          {...field}
          namesOrigin
          label={name}
          measure={seenAlong(side, corner.along)}
          lengthMm={wall.lengthMm}
          onType={(along) => onType({ ...corner, along: storedAlong(side, along) })}
          onChange={(along) => onChange({ ...corner, along: storedAlong(side, along) })}
        />
        <HeightField
          {...{ ...field, words, scopeHeightMm }}
          namesOrigin
          label={name}
          measure={corner.up}
          onType={(up) => onType({ ...corner, up })}
          onChange={(up) => onChange({ ...corner, up })}
        />
        {onRemove && (
          <Button
            aria-label={`Remove corner ${index + 1}`}
            data-area-control={removeCornerControl(index)}
            onClick={onRemove}
          >
            Remove
          </Button>
        )}
      </td>
    </tr>
  )
}

interface CornersActionsProps {
  corners: readonly OutlineCorner[]
  onAdd: () => void
  onChange: (corners: readonly OutlineCorner[]) => void
}

/** The control that adds a corner, and the ones that turn the whole outline over. */
function CornersActions({ corners, onAdd, onChange }: CornersActionsProps) {
  return (
    <div className="finish-areas__row">
      <Button data-area-control={ADD_CORNER_CONTROL} onClick={onAdd}>
        Add a corner
      </Button>
      <Button onClick={() => onChange(corners.map(mirrored))}>Mirror</Button>
      <Button onClick={() => onChange(corners.map(flipped))}>Flip</Button>
    </div>
  )
}

interface CornersProps extends Omit<FinishAreaOutlineProps, 'walls'> {
  wall: NamedWall
}

/** The corners of an outline on a wall of the scope, and the changes of all of them. */
function Corners({ outline, wall, onType, onChange, focusAfterChange, ...fields }: CornersProps) {
  const { corners } = outline
  const withCorner = (index: number, corner: OutlineCorner): Outline => ({
    ...outline,
    corners: corners.map((other, place) => (place === index ? corner : other)),
  })
  const changeCorners = (next: readonly OutlineCorner[]): void =>
    onChange({ ...outline, corners: next })
  function add(): void {
    const size = { widthMm: wall.lengthMm, heightMm: fields.scopeHeightMm ?? 0 }
    focusAfterChange([removeCornerControl(corners.length)])
    changeCorners(withCornerAtEnd(corners, { face: wall.face, size }))
  }
  function remove(index: number): void {
    // An outline with the fewest corners has no remove button, so the focus goes to the add button.
    focusAfterChange([removeCornerControl(Math.max(index - 1, 0)), ADD_CORNER_CONTROL])
    changeCorners(corners.filter((_, other) => other !== index))
  }
  return (
    <>
      <table className="finish-areas__corners" aria-label="Corners">
        <tbody>
          {corners.map((corner, index) => (
            <CornerRow
              {...{ ...fields, index, corner, wall }}
              key={index}
              onType={(next) => onType(withCorner(index, next))}
              onChange={(next) => onChange(withCorner(index, next))}
              onRemove={corners.length > FEWEST_CORNERS ? () => remove(index) : undefined}
            />
          ))}
        </tbody>
      </table>
      <CornersActions corners={corners} onAdd={add} onChange={changeCorners} />
    </>
  )
}

/** The wall of an outline and its corners. On a wall outside the scope it has no place to show. */
export function FinishAreaOutline({ walls, ...props }: FinishAreaOutlineProps) {
  const { outline, onChange } = props
  const wall = walls.find(({ face }) => isSameFace(face, outline))
  return (
    <>
      <OneWallField {...{ wall, walls }} onChoose={(chosen) => onChange(onWall(outline, chosen))} />
      {wall && <Corners {...props} wall={wall} />}
    </>
  )
}
