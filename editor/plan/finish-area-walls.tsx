import { useEffect, useId, useRef } from 'react'
import {
  isSameFace,
  type FaceRun,
  type FaceSpan,
  type ScopeFace,
  type UnitPreferences,
  type WallFaceId,
} from '../../core'
import { Field, Segmented } from '../design-system'
import { seenEnds, spanWithSeenEnds, type SeenAlong } from './face-side-words'
import { MeasureField } from './measure-field'
import { measuredFrom } from './measured-from'
import { oneWallSpans, type OneWallSpans } from './one-wall-spans'
import type { LiveEntryEdit } from './use-live-entry'

/** A wall side of the scope and those beside it, with the name it has on screen. */
export interface NamedWall extends ScopeFace {
  name: string
  /** The length of the face that a person sees. */
  lengthMm: number
}

function coversWall(run: FaceRun, face: WallFaceId): boolean {
  return run.kind === 'all'
    ? !(run.except ?? []).some((except) => isSameFace(except, face))
    : run.spans.some((span) => isSameFace(span, face))
}

function allWallsExcept(except: readonly WallFaceId[]): FaceRun {
  return except.length === 0 ? { kind: 'all' } : { kind: 'all', except }
}

/** The run without the walls that are not in the list, so that the list shows all that it has. */
function onListedWalls(run: FaceRun, walls: readonly NamedWall[]): FaceRun {
  if (run.kind === 'all') return run
  const spans = run.spans.filter((span) => walls.some(({ face }) => isSameFace(face, span)))
  return { kind: 'faces', spans }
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

/** The other kind of run over the walls that the run covers now, or over all when it covers none. */
function inOtherKind(run: FaceRun, walls: readonly NamedWall[]): FaceRun {
  const faces = walls.map(({ face }) => face)
  if (run.kind === 'all') {
    return { kind: 'faces', spans: faces.filter((face) => coversWall(run, face)) }
  }
  const uncovered = faces.filter((face) => !coversWall(run, face))
  return allWallsExcept(uncovered.length === faces.length ? [] : uncovered)
}

const RUN_OPTIONS = [
  { value: 'all', label: 'All walls' },
  { value: 'faces', label: 'Chosen walls' },
] satisfies { value: FaceRun['kind']; label: string }[]

function faceKey({ wallId, side }: WallFaceId): string {
  return `${wallId} ${side}`
}

interface WallChecklistProps {
  run: FaceRun
  walls: readonly NamedWall[]
  onChange: (run: FaceRun) => void
  /** The pointer or the focus is on a wall of the list, or has left it. */
  onPointAtWall: (face: WallFaceId | null) => void
}

function WallChecklist({ run, walls, onChange, onPointAtWall }: WallChecklistProps) {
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
    onChange(withWall(onListedWalls(run, walls), face, !isCovered))
  }
  return walls.map(({ face, name }) => (
    <label
      key={faceKey(face)}
      className="finish-areas__wall"
      onPointerEnter={() => onPointAtWall(face)}
      onPointerLeave={() => onPointAtWall(null)}
      onFocus={() => onPointAtWall(face)}
      onBlur={() => onPointAtWall(null)}
    >
      <input type="checkbox" checked={coversWall(run, face)} onChange={() => toggle(face)} />
      {name}
    </label>
  ))
}

interface OneWallFieldProps {
  spans: OneWallSpans<NamedWall>
  walls: readonly NamedWall[]
  onChange: (run: FaceRun) => void
}

/** The wall that an accent panel or a wrap around the corners is on. */
function OneWallField({ spans: { wall, movedTo }, walls, onChange }: OneWallFieldProps) {
  const selectId = useId()
  return (
    <Field htmlFor={selectId} label="Wall">
      <select
        id={selectId}
        className="ds-field__control"
        value={wall ? faceKey(wall.face) : ''}
        onChange={({ target }) => {
          const chosen = walls.filter(({ face }) => faceKey(face) === target.value)
          onChange({ kind: 'faces', spans: chosen.flatMap(movedTo) })
        }}
      >
        {wall === undefined && (
          <option value="" disabled>
            Choose a wall
          </option>
        )}
        {walls.map(({ face, name }) => (
          <option key={faceKey(face)} value={faceKey(face)}>
            {name}
          </option>
        ))}
      </select>
    </Field>
  )
}

const ALONG_ORIGINS = [
  { value: 'left', label: 'from the left' },
  { value: 'right', label: 'from the right' },
  { value: 'center', label: 'from the middle' },
] satisfies { value: SeenAlong['from']; label: string }[]

/** The ends of a span, each with the end of the wall that an absent one stands for. */
const SPAN_ENDS = [
  { end: 'left', word: 'from', wallEnd: { from: 'left', mm: 0 } },
  { end: 'right', word: 'to', wallEnd: { from: 'right', mm: 0 } },
] as const

interface SpanFieldsProps {
  span: FaceSpan
  /** The wall that the span is on. */
  wall: NamedWall
  preferences: UnitPreferences
  edit: LiveEntryEdit
  onType: (span: FaceSpan) => void
  onChange: (span: FaceSpan) => void
}

/** Where a span starts and ends along its wall. */
function SpanFields({
  span,
  wall: { name, lengthMm },
  onType,
  onChange,
  ...field
}: SpanFieldsProps) {
  const ends = seenEnds(span)
  return SPAN_ENDS.map(({ end, word, wallEnd }) => {
    const measure: SeenAlong = ends[end] ?? wallEnd
    const spanWith = (along: SeenAlong): FaceSpan =>
      spanWithSeenEnds(span, { ...ends, [end]: along })
    return (
      <MeasureField
        {...field}
        key={end}
        label={`${name}, ${word}`}
        measure={measure}
        origins={ALONG_ORIGINS}
        onType={(typed) => onType(spanWith(typed))}
        remeasured={(from, before) => measuredFrom(from, before, { nearEnd: 'left', lengthMm })}
        onChange={(chosen) => onChange(spanWith(chosen))}
      />
    )
  })
}

interface ChosenSpansProps extends Omit<SpanFieldsProps, 'span' | 'wall' | 'onType' | 'onChange'> {
  spans: readonly FaceSpan[]
  walls: readonly NamedWall[]
  onType: (run: FaceRun) => void
  onChange: (run: FaceRun) => void
}

/** The ends of each span on a wall of the list, in the order of the walls. */
function ChosenSpans({ spans, walls, onType, onChange, ...field }: ChosenSpansProps) {
  const runWith = (span: FaceSpan, next: FaceSpan): FaceRun => ({
    kind: 'faces',
    spans: spans.map((other) => (other === span ? next : other)),
  })
  return walls.flatMap((wall) =>
    spans
      .filter((span) => isSameFace(span, wall.face))
      .map((span, index) => (
        <SpanFields
          {...field}
          key={`${faceKey(wall.face)} ${index}`}
          span={span}
          wall={wall}
          onType={(next) => onType(runWith(span, next))}
          onChange={(next) => onChange(runWith(span, next))}
        />
      )),
  )
}

export interface FinishAreaWallsProps extends WallChecklistProps {
  preferences: UnitPreferences
  edit: LiveEntryEdit
  /** Takes the ends of a span while they are typed. */
  onType: (run: FaceRun) => void
}

/** The walls that a band runs along, and where it starts and ends on each chosen one. */
export function FinishAreaWalls({
  run,
  walls,
  preferences,
  edit,
  onType,
  onChange,
  onPointAtWall,
}: FinishAreaWallsProps) {
  const spans = run.kind === 'faces' ? run.spans : []
  const oneWall = oneWallSpans(spans, walls)
  return (
    <fieldset>
      <legend>Walls</legend>
      <Segmented
        asGroup={false}
        options={RUN_OPTIONS}
        value={run.kind}
        onSelect={(kind) => kind !== run.kind && onChange(inOtherKind(run, walls))}
      />
      {oneWall ? (
        <OneWallField {...{ walls, onChange }} spans={oneWall} />
      ) : (
        <WallChecklist {...{ run, walls, onChange, onPointAtWall }} />
      )}
      <ChosenSpans {...{ spans, walls, preferences, edit, onType, onChange }} />
    </fieldset>
  )
}
