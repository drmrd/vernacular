import { useState, type ReactElement } from 'react'
import {
  bayFaceMeasures,
  bayFromFaceMeasure,
  sideAngles,
  type Bay,
  type BayChanges,
  type BayFace,
  type TypedBayMeasure,
  type UnitPreferences,
} from '../../../core'
import { AngleField } from '../../plan/angle-field'
import { DEG_TO_RAD, RAD_TO_DEG } from '../../plan/angles'
import { LengthField } from '../../plan/length-field'
import { commitRefusal, type CommitOutcome } from '../../plan/rejection-message'
import { leftSideEnd, rightSideEnd, type BaySideEnd } from './bay-facet-names'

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
  onPress: (changes: BayChanges, onApplied?: () => void) => void
}

// Enough places to keep any angle a person types, and few enough to drop the noise of the radians.
const STORED_DEGREE_PLACES = 9

const SIDE_MEASURE = { start: 'startSide', end: 'endSide' } as const
const ANGLE_KEY = { start: 'sideAngle', end: 'endSideAngle' } as const

function sizeChanges({ width, depth, sideAngle, endSideAngle }: Bay): BayChanges {
  return { width, depth, sideAngle: sideAngle ?? null, endSideAngle: endSideAngle ?? null }
}

function sideLength(facetLengths: readonly number[], end: BaySideEnd): number {
  return (end === 'start' ? facetLengths[0] : facetLengths.at(-1)) as number
}

/** The angle of a side in degrees. Only a canted bay has the fields, and it stores an angle. */
function angleOf(bay: Bay, end: BaySideEnd): number {
  return (end === 'start' ? bay.sideAngle : (bay.endSideAngle ?? bay.sideAngle)) as number
}

type AngleFieldsProps = Pick<BaySizeFieldsProps, 'bay' | 'onChange' | 'onPress'>

/** An angle that a rule refuses leaves the bay as it was, and the message of the rule shows. */
function useRefusableChange(onChange: (changes: BayChanges) => CommitOutcome) {
  const [refusal, setRefusal] = useState<string | null>(null)
  const attempt = (changes: BayChanges) => {
    setRefusal(commitRefusal(() => onChange(changes)))
  }
  return { refusal, attempt }
}

interface AngleLinkProps {
  linked: boolean
  onToggle: (linked: boolean) => void
}

function AngleLink({ linked, onToggle }: AngleLinkProps): ReactElement {
  return (
    <label>
      <input
        type="checkbox"
        checked={linked}
        onChange={(event) => onToggle(event.target.checked)}
      />
      Keep side angles equal
    </label>
  )
}

// The link starts on for a bay with one stored angle. Switching it off stores nothing; switching
// it on again gives both sides the angle of the left side. A bay that comes to store two angles,
// from a typed side length or an undo, shows the link off.
function BaySideAngleFields({ bay, onChange, onPress }: AngleFieldsProps): ReactElement {
  const [linkChosen, setLinked] = useState(bay.endSideAngle === undefined)
  const linked = linkChosen && bay.endSideAngle === undefined
  const { refusal, attempt } = useRefusableChange(onChange)
  const left = leftSideEnd(bay)
  const stored = { sideAngle: angleOf(bay, 'start'), endSideAngle: angleOf(bay, 'end') }
  const typeAngle = (end: BaySideEnd) => (radians: number) => {
    const degrees = Number((radians * RAD_TO_DEG).toFixed(STORED_DEGREE_PLACES))
    attempt(linked ? { sideAngle: degrees } : { ...stored, [ANGLE_KEY[end]]: degrees })
  }
  const toggleLink = (isLinked: boolean) => {
    if (!isLinked) return setLinked(false)
    onPress({ sideAngle: angleOf(bay, left), endSideAngle: null }, () => setLinked(true))
  }
  const angleField = (label: string, end: BaySideEnd) => (
    <AngleField
      inputId={`bay-${ANGLE_KEY[end]}-${bay.id}`}
      label={label}
      rotation={angleOf(bay, end) * DEG_TO_RAD}
      onCommit={typeAngle(end)}
    />
  )
  return (
    <>
      {angleField('Left side angle', left)}
      {angleField('Right side angle', rightSideEnd(bay))}
      <AngleLink linked={linked} onToggle={toggleLink} />
      {refusal === null ? null : <p role="alert">{refusal}</p>}
    </>
  )
}

/**
 * The depth, the length of each facet from the left, the width, and the side angles of a bay, read
 * along one face of its walls. A box has no side lengths and no angles to type.
 */
export function BaySizeFields(props: BaySizeFieldsProps): ReactElement {
  const { bay, hostThickness, face, preferences, onChange, onPress } = props
  const measures = bayFaceMeasures(bay, hostThickness, face)
  const isCanted = sideAngles(bay) !== undefined
  const field = (label: string, valueMm: number, measure: TypedBayMeasure['measure']) => (
    <LengthField
      inputId={`bay-${measure}-${bay.id}`}
      label={label}
      valueMm={valueMm}
      preferences={preferences}
      onCommitMm={(value) =>
        onChange(sizeChanges(bayFromFaceMeasure(bay, hostThickness, { face, measure, value })))
      }
    />
  )
  const sideField = (label: string, end: BaySideEnd) =>
    isCanted ? field(label, sideLength(measures.facetLengths, end), SIDE_MEASURE[end]) : null
  return (
    <>
      {field('Depth', measures.depth, 'depth')}
      {sideField('Left side', leftSideEnd(bay))}
      {field('Front', measures.facetLengths[1] as number, 'front')}
      {sideField('Right side', rightSideEnd(bay))}
      {field('Width', measures.width, 'width')}
      {isCanted ? <BaySideAngleFields bay={bay} onChange={onChange} onPress={onPress} /> : null}
    </>
  )
}
