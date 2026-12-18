import { useContext, useSyncExternalStore } from 'react'
import type { Floor } from '../../../core'
import { ActiveFloorContext } from '../../../bridge'
import { EditorSessionContext } from '../../../bridge/react/editor-session-context'
import { placementRefusalMessage } from '../../plan/overlay-announce'
import { hasFloorAbove } from '../../plan/place-stair'
import { Chip } from '../../tools/tool-chip'
import type { ToolChipProps } from '../../tools/tool-entry'

const NO_FLOORS: readonly Floor[] = []
const IGNORE_CHANGES = () => () => {}

// The rack renders bare in stories and isolated tests, outside the editor session
// and active-floor providers. Reading both contexts directly, rather than through
// the hooks that throw without a provider, keeps that bare render working: with no
// project in scope the panel cannot know the floor stack, so it does not withhold a
// tool over a question it cannot answer.
function useStairsUnavailable(): boolean {
  const session = useContext(EditorSessionContext)
  const activeFloor = useContext(ActiveFloorContext)
  const floors = useSyncExternalStore(
    session?.subscribe ?? IGNORE_CHANGES,
    session === null ? () => NO_FLOORS : () => session.getProject().floors,
  )
  const activeFloorId = useSyncExternalStore(
    activeFloor?.subscribe ?? IGNORE_CHANGES,
    activeFloor === null ? () => null : activeFloor.getActiveFloorId,
  )
  return session !== null && !hasFloorAbove(floors, activeFloorId)
}

// Stairs is the one chip the project can withhold: a stair spans two floors, so it
// is offered only while a floor sits above the one in hand, and it borrows the
// refusal the placement glue would otherwise raise on a click.
export function StairToolChip({ entry, active, select, fallbackTabStop }: ToolChipProps) {
  const stairsUnavailable = useStairsUnavailable()
  return (
    <Chip
      label={entry.label}
      icon={entry.icon}
      active={active}
      onSelect={select}
      fallbackTabStop={fallbackTabStop}
      unavailable={stairsUnavailable}
      unavailableReason={placementRefusalMessage('no-floor-above')}
    />
  )
}
