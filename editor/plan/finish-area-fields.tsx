import { useEffect, useId, useRef } from 'react'
import {
  isSameFace,
  type FaceRun,
  type FinishRegion,
  type HeightRef,
  type UnitPreferences,
  type WallFaceId,
} from '../../core'
import { Segmented } from '../design-system'
import { CLADDING_FIELD_UNITS } from '../paint/cladding-field-units'
import type { Band } from '../paint/finish-area-shapes'
import { LengthField } from './length-field'
import { NameField } from './name-field'
import type { LiveEntryEdit } from './use-live-entry'

/** A wall side of the scope, with the name it has on screen. */
export interface NamedWall {
  face: WallFaceId
  name: string
}

export interface FinishAreaFieldsProps {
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

/** The same place, measured from elsewhere. */
function measuredFrom(
  from: HeightRef['from'],
  { from: measuredBefore, mm }: HeightRef,
  scopeHeightMm: number | undefined,
): HeightRef {
  if (scopeHeightMm === undefined) return { from, mm }
  const middleMm = scopeHeightMm / 2
  const aboveBottom = { bottom: mm, top: scopeHeightMm - mm, center: middleMm + mm }
  const aboveBottomMm = aboveBottom[measuredBefore]
  const measured = {
    bottom: aboveBottomMm,
    top: scopeHeightMm - aboveBottomMm,
    center: aboveBottomMm - middleMm,
  }
  return { from, mm: measured[from] }
}

interface HeightFieldProps extends Pick<
  FinishAreaFieldsProps,
  'preferences' | 'words' | 'scopeHeightMm'
> {
  label: string
  height: HeightRef
  edit: LiveEntryEdit
  /** Takes a value while it is typed. */
  onType: (height: HeightRef) => void
  onChange: (height: HeightRef) => void
}

function HeightField({
  label,
  height,
  preferences,
  words,
  scopeHeightMm,
  edit,
  onType,
  onChange,
}: HeightFieldProps) {
  const inputId = useId()
  return (
    <div className="finish-areas__height">
      <LengthField
        inputId={inputId}
        label={label}
        valueMm={height.mm}
        preferences={preferences}
        startUnits={CLADDING_FIELD_UNITS}
        liveEdit={edit}
        onCommitMm={(mm) => onType({ ...height, mm })}
      />
      <select
        className="ds-field__control"
        aria-label={label}
        value={height.from}
        onChange={(event) =>
          onChange(measuredFrom(event.target.value as HeightRef['from'], height, scopeHeightMm))
        }
      >
        <option value="bottom">{words.bottom}</option>
        <option value="top">{words.top}</option>
        <option value="center">from the middle</option>
      </select>
    </div>
  )
}

function coversWall(run: FaceRun, face: WallFaceId): boolean {
  return run.kind === 'all'
    ? !(run.except ?? []).some((except) => isSameFace(except, face))
    : run.spans.some((span) => isSameFace(span, face))
}

function allWallsExcept(except: readonly WallFaceId[]): FaceRun {
  return except.length === 0 ? { kind: 'all' } : { kind: 'all', except }
}

/** The run with a wall added to it or taken from it. A wall that is added is covered whole. */
function withWall(run: FaceRun, face: WallFaceId, isCovered: boolean): FaceRun {
  if (run.kind === 'all') {
    const except = (run.except ?? []).filter((other) => !isSameFace(other, face))
    return allWallsExcept(isCovered ? except : [...except, face])
  }
  const spans = run.spans.filter((span) => !isSameFace(span, face))
  return { kind: 'faces', spans: isCovered ? [...spans, face] : spans }
}

/** The other kind of run over the walls that the run covers now. */
function inOtherKind(run: FaceRun, walls: readonly NamedWall[]): FaceRun {
  const faces = walls.map(({ face }) => face)
  return run.kind === 'all'
    ? { kind: 'faces', spans: faces.filter((face) => coversWall(run, face)) }
    : allWallsExcept(faces.filter((face) => !coversWall(run, face)))
}

const RUN_OPTIONS = [
  { value: 'all', label: 'All walls' },
  { value: 'faces', label: 'Chosen walls' },
] satisfies { value: FaceRun['kind']; label: string }[]

interface WallRunFieldProps extends Pick<FinishAreaFieldsProps, 'walls' | 'onPointAtWall'> {
  run: FaceRun
  onChange: (run: FaceRun) => void
}

function WallRunField({ run, walls, onChange, onPointAtWall }: WallRunFieldProps) {
  const latestPointAtWall = useRef(onPointAtWall)
  useEffect(() => {
    latestPointAtWall.current = onPointAtWall
  }, [onPointAtWall])
  // The rows can go away under the pointer or the focus, which then reports no leave.
  useEffect(() => () => latestPointAtWall.current(null), [])
  const isOnlyWall = walls.filter(({ face }) => coversWall(run, face)).length === 1
  function toggle(face: WallFaceId): void {
    const isCovered = coversWall(run, face)
    // A band on no wall would leave an area that nothing shows.
    if (isCovered && isOnlyWall) return
    onChange(withWall(run, face, !isCovered))
  }
  return (
    <fieldset>
      <legend>Walls</legend>
      <Segmented
        asGroup={false}
        options={RUN_OPTIONS}
        value={run.kind}
        onSelect={(kind) => kind !== run.kind && onChange(inOtherKind(run, walls))}
      />
      {walls.map(({ face, name }) => (
        <label
          key={`${face.wallId} ${face.side}`}
          className="finish-areas__wall"
          onPointerEnter={() => onPointAtWall(face)}
          onPointerLeave={() => onPointAtWall(null)}
          onFocus={() => onPointAtWall(face)}
          onBlur={() => onPointAtWall(null)}
        >
          <input type="checkbox" checked={coversWall(run, face)} onChange={() => toggle(face)} />
          {name}
        </label>
      ))}
    </fieldset>
  )
}

const ENDS_NOTHING: LiveEntryEdit = {
  commit: () => ({ status: 'unchanged' }),
  cancel: () => {},
}

const BAND_EDGES = [
  { edge: 'bottom', label: 'From' },
  { edge: 'top', label: 'To' },
] as const

interface BandFieldsProps extends Omit<FinishAreaFieldsProps, 'region' | 'edit' | 'onUpdate'> {
  band: Band
  edit: LiveEntryEdit
  onType: (changes: Partial<Band>) => void
  onChange: (changes: Partial<Band>) => void
}

function BandFields({ band, walls, onType, onChange, onPointAtWall, ...heights }: BandFieldsProps) {
  return (
    <>
      {BAND_EDGES.map(({ edge, label }) => (
        <HeightField
          {...heights}
          key={edge}
          label={label}
          height={band[edge]}
          onType={(height) => onType({ [edge]: height })}
          onChange={(height) => onChange({ [edge]: height })}
        />
      ))}
      <WallRunField
        run={band.run}
        walls={walls}
        onChange={(run) => onChange({ run })}
        onPointAtWall={onPointAtWall}
      />
    </>
  )
}

/** The name of an area, and the heights and the walls of its band. */
export function FinishAreaFields({
  region: { id, name = '', parts },
  edit = ENDS_NOTHING,
  onUpdate,
  ...fields
}: FinishAreaFieldsProps) {
  const band = parts.find((part): part is Band => part.kind === 'band')
  const withBand = (changes: Partial<Band>): Pick<FinishRegion, 'parts'> => ({
    parts: parts.map((part) => (part === band ? { ...band, ...changes } : part)),
  })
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
      {band !== undefined && (
        <BandFields
          {...fields}
          band={band}
          edit={edit}
          onType={(changes) => onUpdate(id, withBand(changes))}
          onChange={(changes) => update(withBand(changes))}
        />
      )}
    </>
  )
}
