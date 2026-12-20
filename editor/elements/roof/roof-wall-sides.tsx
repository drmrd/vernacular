import { useId } from 'react'
import {
  roofEdgeFacing,
  setRoofEdgeKinds,
  type CompassPoint,
  type Project,
  type Roof,
  type RoofEdge,
} from '../../../core'
import { SectionLabel, Stack } from '../../design-system'
import type { ElementInspectorProps } from '../element-editor'
import './roof-wall-sides.css'

const LAST_EAVE_REASON = 'A roof needs at least one eave'

function sideTitle(side: CompassPoint): string {
  return `${side.charAt(0).toUpperCase()}${side.slice(1)} side`
}

/** The name of each side, in outline order: "North side", or "North side 1" when two share a point. */
function sideNames(roof: Roof, northBearing: number | undefined): string[] {
  const sides = roof.outline.map((edge) => roofEdgeFacing(roof, edge.id, northBearing))
  return sides.map((side, index) => {
    if (side === undefined) return ''
    const sharing = sides.filter((other) => other === side)
    const title = sideTitle(side)
    return sharing.length > 1
      ? `${title} ${sides.slice(0, index + 1).filter((other) => other === side).length}`
      : title
  })
}

interface WallSideCheckboxProps {
  name: string
  edge: RoofEdge
  onlyEave: boolean
  onChange: (kind: 'eave' | 'abutting') => void
}

function WallSideCheckbox({ name, edge, onlyEave, onChange }: WallSideCheckboxProps) {
  const reasonId = useId()
  return (
    <div>
      <label className="roof-wall-side">
        <input
          type="checkbox"
          checked={edge.kind === 'abutting'}
          aria-disabled={onlyEave || undefined}
          aria-describedby={onlyEave ? reasonId : undefined}
          onChange={(event) => {
            if (!onlyEave) onChange(event.target.checked ? 'abutting' : 'eave')
          }}
        />
        {name}
      </label>
      {onlyEave ? (
        <p id={reasonId} className="ds-field__hint">
          {LAST_EAVE_REASON}
        </p>
      ) : null}
    </div>
  )
}

interface RoofWallSidesProps {
  roof: Roof
  floorId: string
  project: Project
  dispatch: ElementInspectorProps['dispatch']
}

/** One checkbox per side: checked when the side runs against a wall, which the user may override. */
export function RoofWallSides({ roof, floorId, project, dispatch }: RoofWallSidesProps) {
  const names = sideNames(roof, project.site?.northBearing)
  const eaveCount = roof.outline.filter((edge) => edge.kind === 'eave').length
  return (
    <div role="group" aria-label="Against a wall">
      <Stack gap="space-1">
        <SectionLabel aria-hidden="true">Against a wall</SectionLabel>
        {roof.outline.map((edge, index) => (
          <WallSideCheckbox
            key={edge.id}
            name={names[index] ?? ''}
            edge={edge}
            onlyEave={edge.kind === 'eave' && eaveCount === 1}
            onChange={(kind) => dispatch(setRoofEdgeKinds(floorId, roof.id, { [edge.id]: kind }))}
          />
        ))}
      </Stack>
    </div>
  )
}
