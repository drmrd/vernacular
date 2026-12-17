import type { Icon } from '@phosphor-icons/react'
import { Door, FrameCorners } from '@phosphor-icons/react'
import { builtinElementTypes, openingKindOfType } from '../../../core'
import { useOpeningTool } from '../../plan/opening-tool-context'
import type { ToolChipProps } from '../../tools/tool-entry'

function openingEntries() {
  return Object.values(builtinElementTypes.entries).filter((t) => t.category === 'opening')
}

/** The kind of chip an armed placement type belongs to. */
type OpeningChipKind = 'door' | 'window'

// The chip kind an armed placement type belongs to. An unknown or non-opening id
// reads as a door, matching the door-first default the panel arms.
function armedOpeningKind(id: string): OpeningChipKind {
  return openingKindOfType(id) === 'window' ? 'window' : 'door'
}

const DEFAULT_DOOR_TYPE: string =
  openingEntries().find((t) => openingKindOfType(t.id) === 'door')?.id ?? 'single-swing-door'

const DEFAULT_WINDOW_TYPE: string =
  openingEntries().find((t) => openingKindOfType(t.id) === 'window')?.id ?? 'double-hung-window'

interface OpeningChipProps {
  kind: OpeningChipKind
  icon: Icon
  label: string
  active: boolean
  select: () => void
  fallbackTabStop?: boolean
}

function OpeningChip({ kind, icon, label, active, select, fallbackTabStop }: OpeningChipProps) {
  const { placementType, setPlacementType } = useOpeningTool()
  const defaultType = kind === 'door' ? DEFAULT_DOOR_TYPE : DEFAULT_WINDOW_TYPE
  const armedKind = armedOpeningKind(placementType)
  const isActive = active && armedKind === kind
  const IconComponent = icon

  // Arming this chip's kind only reaches for the default type when the armed type
  // belongs to the other kind. A pocket door stays a pocket door when the Door chip
  // is pressed again, so a press never silently discards the variant the user chose
  // in the type chooser.
  function handleClick() {
    select()
    if (armedKind !== kind) {
      setPlacementType(defaultType)
    }
  }

  return (
    <button
      type="button"
      role="radio"
      aria-checked={isActive}
      tabIndex={isActive || fallbackTabStop ? 0 : -1}
      className={`ds-segmented__option tools-panel__chip${isActive ? ' is-active' : ''}`}
      onClick={handleClick}
    >
      <IconComponent size={16} aria-hidden="true" />
      {label}
    </button>
  )
}

/** The Door and Window chips of the opening tool, one radio per opening kind. */
export function OpeningToolChips({ active, select, fallbackTabStop }: ToolChipProps) {
  // Only the Door chip takes fallbackTabStop: one tab stop is enough for the group.
  return (
    <>
      <OpeningChip
        kind="door"
        icon={Door}
        label="Door"
        active={active}
        select={select}
        fallbackTabStop={fallbackTabStop}
      />
      <OpeningChip
        kind="window"
        icon={FrameCorners}
        label="Window"
        active={active}
        select={select}
      />
    </>
  )
}
