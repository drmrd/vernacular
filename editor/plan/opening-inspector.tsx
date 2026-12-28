import { useState, type ReactElement } from 'react'
import './opening-inspector.css'
import {
  clearMainEntrance,
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  inchesToMillimeters,
  markMainEntrance,
  millimetersToInches,
  openingHeadIsAboveWall,
  openingKindOfType,
  roundToDecimalPlaces,
  setOpeningType,
  type Bay,
  type ProjectCommand,
  type EntranceRole,
  type Opening,
  type OpeningDimensions,
  type UnitPreferences,
  type UnitSystem,
  type Wall,
} from '../../core'
import { Stack } from '../design-system'
import { OpeningControls } from './opening-controls'
import { LengthField } from './length-field'
import { OpeningOptionGroup, StoredOpeningTypeOption } from './opening-type-chooser'
import { groupedOpeningTypes } from './opening-type-options'
import {
  explainedByLimit,
  openingWidthLimit,
  resizeWithinWall,
  widthLimitNotice,
} from './opening-width-limits'
import { commitRefusal, type CommitOutcome } from './rejection-message'

// Decimal places the rounded millimeter value keeps after the whole-plus-fraction
// inch conversion below, chosen to erase floating point noise (e.g. 774.6999999999999)
// without discarding any precision a fractional inch could plausibly need in mm.
const FRACTION_RESULT_PRECISION = 4

/* eslint-disable no-magic-numbers -- the inch-fraction table is data: each numerator and denominator is the fraction it names. */
const FRACTION_CHIPS = [
  { label: '1/16"', text: '1/16', fraction: 1 / 16 },
  { label: '1/8"', text: '1/8', fraction: 1 / 8 },
  { label: '1/4"', text: '1/4', fraction: 1 / 4 },
  { label: '3/8"', text: '3/8', fraction: 3 / 8 },
  { label: '1/2"', text: '1/2', fraction: 1 / 2 },
  { label: '5/8"', text: '5/8', fraction: 5 / 8 },
  { label: '3/4"', text: '3/4', fraction: 3 / 4 },
  { label: '7/8"', text: '7/8', fraction: 7 / 8 },
] as const
/* eslint-enable no-magic-numbers */

/**
 * Replaces the fractional part of a dimension while preserving its whole inches:
 * a width of 30 1/4" pressed with the 1/2" chip becomes 30 1/2", not 30 3/4".
 * Idempotent by construction, since it always derives from the whole inches
 * already present in valueMm rather than accumulating onto the previous press.
 */
function withFractionSetMm(valueMm: number, fraction: number): number {
  const wholeInches = Math.floor(millimetersToInches(valueMm))
  return roundToDecimalPlaces(
    inchesToMillimeters(wholeInches + fraction),
    FRACTION_RESULT_PRECISION,
  )
}

/**
 * The label of the fraction chip matching a dimension's current fractional inches,
 * or null when the value is a whole number of inches. Rounded to the same precision
 * as withFractionSetMm to erase the floating point noise a millimeter round trip
 * introduces (e.g. 774.7mm converts to 30.500000000000004", not exactly 30.5").
 */
function activeFractionLabel(valueMm: number): string | null {
  const inches = millimetersToInches(valueMm)
  const fractionalInches = roundToDecimalPlaces(
    inches - Math.floor(inches),
    FRACTION_RESULT_PRECISION,
  )
  const activeChip = FRACTION_CHIPS.find((chip) => chip.fraction === fractionalInches)
  return activeChip ? activeChip.label : null
}

// Default unit preferences for each system. The inspector formats and parses
// against the active system's defaults, mirroring the wall thickness editor.
const PREFERENCES_BY_UNITS: Record<UnitSystem, UnitPreferences> = {
  metric: DEFAULT_METRIC_PREFERENCES,
  imperial: DEFAULT_IMPERIAL_PREFERENCES,
}

interface FractionChipsProps {
  dimensionLabel: string
  valueMm: number
  onSetFraction: (fraction: number) => void
}

function FractionChips({
  dimensionLabel,
  valueMm,
  onSetFraction,
}: FractionChipsProps): ReactElement {
  const activeLabel = activeFractionLabel(valueMm)
  return (
    <ul
      className="opening-inspector__fraction-chips"
      aria-label={`Fraction chips for ${dimensionLabel}`}
    >
      {FRACTION_CHIPS.map(({ label, text, fraction }) => (
        <li key={label}>
          <button
            type="button"
            aria-label={`Set fraction to ${text} inch`}
            aria-pressed={activeLabel === label}
            className={`opening-inspector__fraction-chip${activeLabel === label ? ' opening-inspector__fraction-chip--active' : ''}`}
            onClick={() => onSetFraction(fraction)}
          >
            {label}
          </button>
        </li>
      ))}
    </ul>
  )
}

export interface OpeningInspectorProps {
  floorId: string
  opening: Opening
  units: UnitSystem
  /** Openings on the same floor; a widened opening slides clear of those on its wall. */
  siblingOpenings?: readonly Opening[]
  /** Bays on the same floor; a widened opening slides clear of them too. */
  siblingBays?: readonly Bay[]
  /** Walls on the same floor; a widened opening slides to stay on its own. */
  siblingWalls?: readonly Wall[]
  /** The height of the walls on the floor; a head above it is noted. */
  wallHeightMm?: number | undefined
  /** True when the opening's wall has a room along only one side, which sets a hung window's sashes. */
  wallHasOneRoomSide?: boolean | undefined
  /** How the door relates to the main entrance; a door that is neither marked nor guessed is 'other'. */
  entranceRole?: EntranceRole | undefined
  dispatch: (command: ProjectCommand) => CommitOutcome
}

// The three editable dimensions, each described by its visible label and the key
// it occupies in a snapshot of the opening. The input id suffix is derived from
// the key (camelCase to kebab-case) so it never falls out of sync.
interface DimensionDescriptor {
  key: keyof OpeningDimensions
  label: string
}

const DIMENSION_DESCRIPTORS: readonly DimensionDescriptor[] = [
  { key: 'width', label: 'Width' },
  { key: 'height', label: 'Height' },
  { key: 'sillHeight', label: 'Sill height' },
]

function kebabCase(key: string): string {
  return key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
}

function openingDimensions(opening: Opening): OpeningDimensions {
  return { width: opening.width, height: opening.height, sillHeight: opening.sillHeight }
}

interface DimensionFieldProps {
  opening: Opening
  inputId: string
  label: string
  valueMm: number
  preferences: UnitPreferences
  onCommitMm: (mm: number) => CommitOutcome
  notice?: string | undefined
}

interface RefusedChip {
  message: string
  opening: Opening
}

/** One dimension, typed or, in an imperial project, set by a fraction chip. */
function DimensionField({ opening, notice, ...field }: DimensionFieldProps): ReactElement {
  const { label, valueMm, preferences, onCommitMm } = field
  // The text of the field stays valid when a chip is refused, so the reason goes in its notice. It
  // stands for the opening it was refused on: any change of that opening ends it.
  const [refusedChip, setRefusedChip] = useState<RefusedChip | null>(null)
  if (refusedChip !== null && refusedChip.opening !== opening) setRefusedChip(null)
  const explanation = refusedChip?.message ?? notice
  const setFraction = (fraction: number): void => {
    const message = commitRefusal(() => onCommitMm(withFractionSetMm(valueMm, fraction)))
    setRefusedChip(message === null ? null : { message, opening })
  }
  return (
    <Stack gap="space-2">
      <LengthField {...field} {...(explanation !== undefined ? { notice: explanation } : {})} />
      {preferences.system === 'imperial' ? (
        <FractionChips dimensionLabel={label} valueMm={valueMm} onSetFraction={setFraction} />
      ) : null}
    </Stack>
  )
}

function headAboveWallNotice(opening: Opening, wallHeightMm: number): string | undefined {
  if (!openingHeadIsAboveWall(opening, wallHeightMm)) return undefined
  return 'The head is above the top of the wall, so the opening is cut off there.'
}

interface DimensionFieldsProps {
  opening: Opening
  preferences: UnitPreferences
  onResize: (dimensions: OpeningDimensions) => CommitOutcome
  widthNotice?: string | undefined
  wallHeightMm: number
}

function DimensionFields({
  opening,
  preferences,
  onResize,
  widthNotice,
  wallHeightMm,
}: DimensionFieldsProps): ReactElement {
  const current = openingDimensions(opening)
  const notices = {
    width: widthNotice,
    height: headAboveWallNotice(opening, wallHeightMm),
    sillHeight: undefined,
  }
  return (
    <>
      {DIMENSION_DESCRIPTORS.map(({ key, label }) => (
        <DimensionField
          key={key}
          opening={opening}
          inputId={`opening-${kebabCase(key)}-${opening.id}`}
          label={label}
          valueMm={current[key]}
          preferences={preferences}
          onCommitMm={(value) => onResize({ ...current, [key]: value })}
          notice={notices[key]}
        />
      ))}
    </>
  )
}

interface OpeningTypeFieldProps {
  opening: Opening
  onChangeType: (type: string) => void
}

function OpeningTypeField({ opening, onChangeType }: OpeningTypeFieldProps): ReactElement {
  const selectId = `opening-type-${opening.id}`
  const { doors, windows, passages } = groupedOpeningTypes()
  return (
    <Stack gap="space-2">
      <label htmlFor={selectId}>Opening type</label>
      <select
        id={selectId}
        value={opening.type}
        onChange={(event) => onChangeType(event.target.value)}
      >
        <OpeningOptionGroup label="Doors" types={doors} />
        <OpeningOptionGroup label="Windows" types={windows} />
        <OpeningOptionGroup label="Passages" types={passages} />
        <StoredOpeningTypeOption type={opening.type} listed={[...doors, ...windows, ...passages]} />
      </select>
    </Stack>
  )
}

interface MainEntranceFieldProps {
  floorId: string
  opening: Opening
  entranceRole: EntranceRole
  dispatch: (command: ProjectCommand) => CommitOutcome
}

function MainEntranceField({
  floorId,
  opening,
  entranceRole,
  dispatch,
}: MainEntranceFieldProps): ReactElement | null {
  if (openingKindOfType(opening.type) !== 'door') {
    return null
  }
  const noteId = `opening-entrance-note-${opening.id}`
  return (
    <Stack gap="space-2">
      <label>
        <input
          type="checkbox"
          aria-describedby={entranceRole === 'guessed' ? noteId : undefined}
          checked={entranceRole === 'marked'}
          onChange={() =>
            dispatch(
              entranceRole === 'marked'
                ? clearMainEntrance()
                : markMainEntrance(floorId, opening.id),
            )
          }
        />
        Main entrance
      </label>
      {entranceRole === 'guessed' ? (
        <p className="ds-field__hint" id={noteId}>
          Vernacular treats this door as the entrance until one is marked.
        </p>
      ) : null}
    </Stack>
  )
}

export function OpeningInspector({
  floorId,
  opening,
  units,
  siblingOpenings = [],
  siblingBays = [],
  siblingWalls = [],
  wallHeightMm = Infinity,
  wallHasOneRoomSide = false,
  entranceRole = 'other',
  dispatch,
}: OpeningInspectorProps): ReactElement {
  const preferences = PREFERENCES_BY_UNITS[units]
  const surroundings = { walls: siblingWalls, openings: siblingOpenings, bays: siblingBays }
  const widthLimit = openingWidthLimit(opening, surroundings, preferences)
  const resize = (dimensions: OpeningDimensions): CommitOutcome => {
    const outcome = dispatch(resizeWithinWall({ floorId, opening, dimensions }, surroundings))
    return explainedByLimit(outcome, dimensions.width, widthLimit)
  }

  return (
    <Stack gap="space-2">
      <OpeningTypeField
        opening={opening}
        onChangeType={(type) => dispatch(setOpeningType(floorId, opening.id, type))}
      />
      <DimensionFields
        {...{ opening, preferences, wallHeightMm }}
        widthNotice={widthLimitNotice(opening, widthLimit)}
        onResize={resize}
      />
      <MainEntranceField {...{ floorId, opening, entranceRole, dispatch }} />
      <OpeningControls
        opening={opening}
        floorId={floorId}
        wallHasOneRoomSide={wallHasOneRoomSide}
        dispatch={dispatch}
      />
    </Stack>
  )
}
