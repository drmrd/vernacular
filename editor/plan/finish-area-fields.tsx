import type { FinishRegion, HeightRef, UnitPreferences, WallFaceId } from '../../core'
import type { Band } from '../paint/finish-area-shapes'
import { FinishAreaWalls, type NamedWall } from './finish-area-walls'
import { MeasureField } from './measure-field'
import { NameField } from './name-field'
import type { LiveEntryEdit } from './use-live-entry'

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

function HeightField({ height, words, scopeHeightMm, ...field }: HeightFieldProps) {
  return (
    <MeasureField
      {...field}
      measure={height}
      origins={[
        { value: 'bottom', label: words.bottom },
        { value: 'top', label: words.top },
        { value: 'center', label: 'from the middle' },
      ]}
      remeasured={(from, measure) => measuredFrom(from, measure, scopeHeightMm)}
    />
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
