import type { ReactElement } from 'react'
import {
  bayFaceMeasures,
  bayForm,
  bayFromTypedMeasure,
  bowSegmentCount,
  leftSideEnd,
  MAX_BOW_SEGMENTS,
  MIN_BOW_SEGMENTS,
  rightSideEnd,
  type Bay,
  type BayChanges,
  type BayFace,
  type BaySideEnd,
  type TypedBayMeasure,
  type UnitPreferences,
} from '../../../core'
import { Field, UnknownOption } from '../../design-system'
import { AngleField, type AngleFieldProps } from '../../plan/angle-field'
import { DEG_TO_RAD, storedDegrees } from '../../plan/angles'
import { LengthField, type LengthFieldProps } from '../../plan/length-field'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { PressOptions } from '../use-press-refusal'
import { BaySidePair } from './bay-side-lock'
import { sizeChanges } from './bay-size-changes'
import { angleOf, useBaySideLock, type BaySideLock } from './use-bay-side-lock'

export interface BaySizeFieldsProps {
  bay: Bay
  /** The effective thickness of the host wall. */
  hostThickness: number
  /** The face of the walls that the fields read and take lengths at. */
  face: BayFace
  preferences: UnitPreferences
  /** A refused change gives back its rejection, and the field shows the message of the rule. */
  onChange: (changes: BayChanges) => CommitOutcome
  /** A refused press leaves the bay as it was, and the inspector shows the message of the rule. */
  onPress: (changes: BayChanges, options?: PressOptions) => void
}

const SIDE_MEASURE = { start: 'startSide', end: 'endSide' } as const
const DEPTH_MEASURE = { start: 'startDepth', end: 'endDepth' } as const
const ANGLE_MEASURE = { start: 'startAngle', end: 'endAngle' } as const

function sideLength(facetLengths: readonly number[], end: BaySideEnd): number {
  return (end === 'start' ? facetLengths[0] : facetLengths.at(-1)) as number
}

/**
 * A typed number becomes the changes of the bay whose given measure reads that number, or the
 * rejection of a size that no such bay can have.
 */
function commitMeasure({
  bay,
  hostThickness,
  face,
  onChange,
}: Pick<BaySizeFieldsProps, 'bay' | 'hostThickness' | 'face' | 'onChange'>) {
  return (measure: TypedBayMeasure['measure'], value: number): CommitOutcome => {
    const typed = bayFromTypedMeasure(bay, hostThickness, { face, measure, value })
    return 'rejection' in typed
      ? { status: 'rejected', rejection: typed.rejection }
      : onChange(sizeChanges(typed.bay))
  }
}

type AngleFieldsProps = Pick<BaySizeFieldsProps, 'bay' | 'hostThickness' | 'face' | 'onChange'> & {
  lock: BaySideLock
}

function BaySideAngleFields(props: AngleFieldsProps): ReactElement {
  const { bay, lock } = props
  const commit = commitMeasure(props)
  const typeAngle = (end: BaySideEnd) => (radians: number) => {
    const measure = lock.locked ? 'angles' : ANGLE_MEASURE[end]
    return commit(measure, storedDegrees(radians))
  }
  const angleField = (label: string, end: BaySideEnd): AngleFieldProps => ({
    inputId: `bay-${ANGLE_MEASURE[end]}-${bay.id}`,
    label,
    rotation: angleOf(bay, end) * DEG_TO_RAD,
    onCommit: typeAngle(end),
  })
  return (
    <>
      <AngleField {...angleField('Left side angle', leftSideEnd(bay))} />
      <AngleField {...angleField('Right side angle', rightSideEnd(bay))} {...lock.follower} />
    </>
  )
}

/** The facet length of a bow follows its width, its depth, and its count, so it takes no entry. */
function ignoreTyped(): void {}

type FacetLengthFieldProps = Pick<BaySizeFieldsProps, 'bay' | 'preferences'> & {
  valueMm: number | undefined
}

function BowFacetLengthField({ bay, preferences, valueMm }: FacetLengthFieldProps): ReactElement {
  return (
    <LengthField
      inputId={`bay-facet-length-${bay.id}`}
      label="Facet length"
      valueMm={valueMm}
      preferences={preferences}
      onCommitMm={ignoreTyped}
      readOnly
    />
  )
}

const BOW_FACET_COUNTS = Array.from(
  { length: MAX_BOW_SEGMENTS - MIN_BOW_SEGMENTS + 1 },
  (_, index) => MIN_BOW_SEGMENTS + index,
)

type FacetCountFieldProps = Pick<BaySizeFieldsProps, 'bay' | 'onPress'>

function BowFacetCountField({ bay, onPress }: FacetCountFieldProps): ReactElement {
  const selectId = `bay-segments-${bay.id}`
  const stored = bowSegmentCount(bay)
  return (
    <Field htmlFor={selectId} label="Number of facets">
      <select
        id={selectId}
        value={stored}
        onChange={(event) => onPress({ segments: Number(event.target.value) })}
      >
        {BOW_FACET_COUNTS.map((count) => (
          <option key={count} value={count}>
            {count}
          </option>
        ))}
        <UnknownOption
          value={String(stored)}
          known={BOW_FACET_COUNTS.includes(stored)}
          label={String(stored)}
        />
      </select>
    </Field>
  )
}

/** A length field of the bay types the length that it shows back as the given measure. */
function measuredLengthFields(props: BaySizeFieldsProps) {
  const { bay, preferences } = props
  const commit = commitMeasure(props)
  return (
    label: string,
    valueMm: number,
    measure: TypedBayMeasure['measure'],
  ): LengthFieldProps => ({
    inputId: `bay-${measure}-${bay.id}`,
    label,
    valueMm,
    preferences,
    onCommitMm: (value) => commit(measure, value),
  })
}

/** The depth of each side of a canted bay, whose side length also follows its angle. */
function BaySideDepthFields(props: BaySizeFieldsProps): ReactElement {
  const { bay, hostThickness, face } = props
  const { sideDepths } = bayFaceMeasures(bay, hostThickness, face)
  const left = leftSideEnd(bay)
  const right = rightSideEnd(bay)
  const field = measuredLengthFields(props)
  return (
    <>
      <LengthField {...field('Left side depth', sideDepths[left], DEPTH_MEASURE[left])} />
      <LengthField {...field('Right side depth', sideDepths[right], DEPTH_MEASURE[right])} />
    </>
  )
}

/**
 * The depth, the two side lengths with the lock between them, the front, the width, and the side
 * angles of a bay, read along one face of its walls. A box has no angles to type. A canted bay whose
 * sides are released also shows the depth of each side.
 * A bow has no sides and no angles either: it shows one read-only Facet length, of a facet between
 * two facets, and a Number of facets select.
 */
export function BaySizeFields(props: BaySizeFieldsProps): ReactElement {
  const { bay, hostThickness, face, preferences, onPress } = props
  const measures = bayFaceMeasures(bay, hostThickness, face)
  const form = bayForm(bay)
  const left = leftSideEnd(bay)
  const right = rightSideEnd(bay)
  const lock = useBaySideLock(bay, onPress, {
    lengthMm: sideLength(measures.facetLengths, left),
    face,
    hostThickness,
    system: preferences.system,
  })
  const field = measuredLengthFields(props)
  const sideField = (label: string, end: BaySideEnd, measure: TypedBayMeasure['measure']) =>
    field(label, sideLength(measures.facetLengths, end), measure)
  return (
    <>
      <LengthField {...field('Depth', measures.depth, 'depth')} />
      {form === 'bow' ? (
        <BowFacetLengthField {...props} valueMm={measures.facetLengths[1]} />
      ) : (
        <>
          <BaySidePair
            lock={lock}
            left={sideField('Left side', left, lock.locked ? 'sides' : SIDE_MEASURE[left])}
            right={sideField('Right side', right, SIDE_MEASURE[right])}
          />
          <LengthField {...field('Front', measures.facetLengths[1] as number, 'front')} />
        </>
      )}
      <LengthField {...field('Width', measures.width, 'width')} />
      {form === 'canted' ? <BaySideAngleFields {...props} lock={lock} /> : null}
      {form === 'canted' && !lock.locked ? <BaySideDepthFields {...props} /> : null}
      {form === 'bow' ? <BowFacetCountField bay={bay} onPress={onPress} /> : null}
    </>
  )
}
