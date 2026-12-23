import { useId } from 'react'
import {
  boxGutterPresetFor,
  resolvePeriod,
  roofGutterFit,
  setRoofEdgeGutters,
  type Project,
  type Roof,
  type RoofEdge,
  type RoofGutter,
  type RoofGutterFit,
} from '../../../core'
import { SectionLabel, Stack } from '../../design-system'
import type { ElementInspectorProps } from '../element-editor'
import { gutteredEaves, newGutterLike } from './guttered-eaves'
import { SharedGutterFields } from './roof-gutter-fields'
import { RoofGutterSides } from './roof-gutter-sides'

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

function gutterOfPeriod(project: Project, floorId: string): RoofGutter {
  const { width, depth, liner } = boxGutterPresetFor(resolvePeriod(project, floorId))
  return { kind: 'box', width, depth, liner }
}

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

function GutterFitNotice({ roof }: { roof: Roof }) {
  const notice = FIT_NOTICES.get(roofGutterFit(roof))
  return notice === undefined ? null : <p role="status">{notice}</p>
}

interface RoofGutterGroupProps {
  roof: Roof
  floorId: string
  project: Project
  dispatch: ElementInspectorProps['dispatch']
}

/** The box gutters of a roof: on all eaves at once, the size they share, and side by side. */
export function RoofGutterGroup({ roof, floorId, project, dispatch }: RoofGutterGroupProps) {
  const hintId = useId()
  const eaves = roof.outline.filter(({ kind }) => kind === 'eave')
  const guttered = gutteredEaves(eaves)
  const newGutter = newGutterLike(guttered, gutterOfPeriod(project, floorId))
  const changeGutters = (
    gutters: Record<string, RoofGutter | null>,
    apply: ElementInspectorProps['dispatch'] = dispatch,
  ) => apply(setRoofEdgeGutters(floorId, roof.id, gutters))
  return (
    <div role="group" aria-label={GUTTERS} aria-describedby={hintId}>
      <Stack gap="space-1">
        <SectionLabel aria-hidden="true">{GUTTERS}</SectionLabel>
        <p id={hintId} className="ds-field__hint">
          {GUTTERS_HINT}
        </p>
        <AllEavesCheckbox eaves={eaves} newGutter={newGutter} onChange={changeGutters} />
        <GutterFitNotice roof={roof} />
        <SharedGutterFields
          key={roof.id}
          roofId={roof.id}
          eaves={guttered}
          units={project.meta.units}
          onChange={changeGutters}
        />
        <RoofGutterSides
          key={`sides-${roof.id}`}
          roof={roof}
          eaves={eaves}
          guttered={guttered}
          units={project.meta.units}
          northBearing={project.site?.northBearing}
          newGutter={newGutter}
          onChange={changeGutters}
        />
      </Stack>
    </div>
  )
}
