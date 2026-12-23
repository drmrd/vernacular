import { useId } from 'react'
import {
  boxGutterPresetFor,
  resolvePeriod,
  setRoofEdgeGutters,
  type Project,
  type Roof,
  type RoofGutter,
} from '../../../core'
import { SectionLabel, Stack } from '../../design-system'
import type { ElementInspectorProps } from '../element-editor'

const GUTTERS = 'Gutters'
const GUTTERS_HINT =
  'A box gutter is a lined trough set into the top of the roof along an eave. It does not show from the ground.'

function gutterOfPeriod(project: Project, floorId: string): RoofGutter {
  const { width, depth, liner } = boxGutterPresetFor(resolvePeriod(project, floorId))
  return { kind: 'box', width, depth, liner }
}

interface RoofGutterGroupProps {
  roof: Roof
  floorId: string
  project: Project
  dispatch: ElementInspectorProps['dispatch']
}

/** One checkbox for all eaves: partly checked while some of them have a gutter. */
export function RoofGutterGroup({ roof, floorId, project, dispatch }: RoofGutterGroupProps) {
  const hintId = useId()
  const eaves = roof.outline.filter(({ kind }) => kind === 'eave')
  const bareEaves = eaves.filter(({ gutter }) => gutter === undefined)
  const everyEaveHasGutter = bareEaves.length === 0
  const toggle = () => {
    const changed = everyEaveHasGutter ? eaves : bareEaves
    const gutter = everyEaveHasGutter ? null : gutterOfPeriod(project, floorId)
    const gutters = Object.fromEntries(changed.map(({ id }) => [id, gutter]))
    dispatch(setRoofEdgeGutters(floorId, roof.id, gutters))
  }
  return (
    <div role="group" aria-label={GUTTERS} aria-describedby={hintId}>
      <Stack gap="space-1">
        <SectionLabel aria-hidden="true">{GUTTERS}</SectionLabel>
        <p id={hintId} className="ds-field__hint">
          {GUTTERS_HINT}
        </p>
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
      </Stack>
    </div>
  )
}
