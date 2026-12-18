import type { Icon } from '@phosphor-icons/react'
import { useId } from 'react'
import { ReasonDescription } from '../../bridge'
import type { ToolChipProps } from './tool-entry'
import '../design-system/segmented.css'
import './tools-panel.css'

const PLANNED_TOOL_REASON = 'Planned, not yet available'

interface ChipProps {
  label: string
  active?: boolean
  /** Arms the chip's tool; a chip with no tool to arm carries none. */
  onSelect?: () => void
  unavailable?: boolean
  icon?: Icon | undefined
  /** Takes the group's single tab stop when no chip is checked. */
  fallbackTabStop?: boolean
  /** Why an unavailable chip cannot be used; defaults to the planned-tool wording. */
  unavailableReason?: string
}

// The tooltip an unavailable chip carries: the caller's reason when it has one,
// otherwise the planned-tool wording the placeholder chips share. An available chip
// carries no tooltip at all.
function chipTitle({ unavailable, unavailableReason }: ChipProps): string | undefined {
  if (unavailable !== true) {
    return undefined
  }
  return unavailableReason ?? PLANNED_TOOL_REASON
}

export function Chip(props: ChipProps) {
  const { label, active, onSelect, unavailable, icon, fallbackTabStop } = props
  const isActive = active === true
  const IconComponent = icon
  const reasonId = useId()
  const reason = chipTitle(props)
  return (
    <>
      <button
        type="button"
        role="radio"
        aria-checked={isActive}
        aria-disabled={unavailable || undefined}
        tabIndex={isActive || fallbackTabStop ? 0 : -1}
        className={`ds-segmented__option tools-panel__chip${isActive ? ' is-active' : ''}`}
        aria-describedby={reason ? reasonId : undefined}
        title={reason}
        onClick={onSelect !== undefined && !unavailable ? onSelect : undefined}
      >
        {IconComponent ? <IconComponent size={16} aria-hidden="true" /> : null}
        {label}
      </button>
      <ReasonDescription id={reasonId} reason={reason} />
    </>
  )
}

/** The standard chip of a registered tool: its label and icon, armed by a click. */
export function ToolChip({ entry, active, select, fallbackTabStop }: ToolChipProps) {
  return (
    <Chip
      label={entry.label}
      icon={entry.icon}
      active={active}
      onSelect={select}
      fallbackTabStop={fallbackTabStop}
    />
  )
}
