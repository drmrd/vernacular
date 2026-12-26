import { useId, type ReactElement } from 'react'
import {
  resolvePeriod,
  roofGutterFit,
  setRoofEdgeGutters,
  type Project,
  type Roof,
  type RoofEdge,
  type RoofGutter,
  type RoofGutterFit,
  type UnitSystem,
} from '../../../core'
import { SectionLabel, Stack } from '../../design-system'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'
import type { ElementInspectorProps } from '../element-editor'
import { gutteredEaves, gutterOfPeriod, newGutterLike } from './guttered-eaves'
import { SharedGutterFields } from './roof-gutter-fields'
import { RoofGutterSides } from './roof-gutter-sides'
import { roofSideNames } from './roof-side-names'

const GUTTERS = 'Gutters'
const GUTTERS_HINT =
  'A box gutter is a lined trough set into the top of the roof along an eave. It does not show from the ground.'

const FIT_NOTICES = new Map<RoofGutterFit, string>([
  [
    'narrowed',
    'The overhang is narrower than the gutter, so the gutter is narrowed to the overhang.',
  ],
  ['no-overhang', 'The eaves have no overhang, so the roof shows no gutter.'],
])

interface AllEavesCheckboxProps {
  eaves: readonly RoofEdge[]
  newGutter: RoofGutter
  onChange: (gutters: Record<string, RoofGutter | null>) => void
}

/** One checkbox for all eaves: partly checked while some of them have a gutter. */
function AllEavesCheckbox({ eaves, newGutter, onChange }: AllEavesCheckboxProps) {
  const bareEaves = eaves.filter(({ gutter }) => gutter === undefined)
  const everyEaveHasGutter = bareEaves.length === 0
  const toggle = () => {
    const changed = everyEaveHasGutter ? eaves : bareEaves
    const gutter = everyEaveHasGutter ? null : newGutter
    onChange(Object.fromEntries(changed.map(({ id }) => [id, gutter])))
  }
  return (
    <label>
      <input
        type="checkbox"
        ref={(checkbox) => {
          if (checkbox === null) return
          checkbox.indeterminate = !everyEaveHasGutter && bareEaves.length < eaves.length
        }}
        checked={everyEaveHasGutter}
        onChange={toggle}
      />
      Box gutters on all eaves
    </label>
  )
}

function GutterFitNotice({ fit }: { fit: RoofGutterFit }) {
  const notice = FIT_NOTICES.get(fit)
  return notice === undefined ? null : <p role="status">{notice}</p>
}

export interface GutterGroupProps {
  /** Ends the id of each field: the id of the roof or of the porch. */
  ownerId: string
  /** The eave sides, each with the gutter it has. */
  eaves: readonly RoofEdge[]
  /** The name of each side by its id. */
  names: ReadonlyMap<string, string>
  fit: RoofGutterFit
  units: UnitSystem
  /** The gutter that a bare side gets. */
  newGutter: RoofGutter
  /** Changes a size through `apply`, the live edit of its field. A press has no `apply`. */
  onChange: (gutters: Record<string, RoofGutter | null>, apply?: ApplyCommand) => CommitOutcome
}

/** The box gutters of a roof or a porch: on all eaves at once, the size they share, and side by side. */
export function GutterGroup(props: GutterGroupProps): ReactElement {
  const { ownerId, eaves, names, fit, units, newGutter, onChange } = props
  const hintId = useId()
  const guttered = gutteredEaves(eaves)
  return (
    <div role="group" aria-label={GUTTERS} aria-describedby={hintId}>
      <Stack gap="space-1">
        <SectionLabel aria-hidden="true">{GUTTERS}</SectionLabel>
        <p id={hintId} className="ds-field__hint">
          {GUTTERS_HINT}
        </p>
        <AllEavesCheckbox eaves={eaves} newGutter={newGutter} onChange={onChange} />
        <GutterFitNotice fit={fit} />
        <SharedGutterFields
          key={ownerId}
          ownerId={ownerId}
          eaves={guttered}
          units={units}
          onChange={onChange}
        />
        <RoofGutterSides
          key={`sides-${ownerId}`}
          ownerId={ownerId}
          eaves={eaves}
          names={names}
          guttered={guttered}
          units={units}
          newGutter={newGutter}
          onChange={onChange}
        />
      </Stack>
    </div>
  )
}

interface RoofGutterGroupProps {
  roof: Roof
  floorId: string
  project: Project
  dispatch: ElementInspectorProps['dispatch']
}

/** The box gutters of a house roof. */
export function RoofGutterGroup({ roof, floorId, project, dispatch }: RoofGutterGroupProps) {
  const eaves = roof.outline.filter(({ kind }) => kind === 'eave')
  const preset = gutterOfPeriod(resolvePeriod(project, floorId))
  const changeGutters = (
    gutters: Record<string, RoofGutter | null>,
    apply: ElementInspectorProps['dispatch'] = dispatch,
  ) => apply(setRoofEdgeGutters(floorId, roof.id, gutters))
  return (
    <GutterGroup
      ownerId={roof.id}
      eaves={eaves}
      names={roofSideNames(roof, project.site?.northBearing)}
      fit={roofGutterFit(roof)}
      units={project.meta.units}
      newGutter={newGutterLike(gutteredEaves(eaves), preset)}
      onChange={changeGutters}
    />
  )
}
