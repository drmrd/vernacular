import { useEffect, useState, type FormEvent, type ReactElement, type Ref } from 'react'
import { planBasement, planUpperFloor, type PlannedFloor } from '../../core'
import {
  Button,
  Field,
  holdBackHeldKey,
  isComposingKey,
  isRepeatedEnter,
  Segmented,
  useFocusOnOpen,
  useOpenerFocus,
} from '../design-system'
import './floor-switcher.css'

export interface FloorSummary {
  id: string
  name: string
  /** Elevation in millimeters. */
  elevation: number
  /** Ceiling height in millimeters; a floor added above goes on top of it. */
  defaultCeilingHeight: number
}

export interface FloorSwitcherProps {
  floors: readonly FloorSummary[]
  activeFloorId: string | null
  onSelectFloor: (id: string) => void
  /** Adds a floor at a default-named, well-ordered placement the switcher computes. */
  onAddFloor: (placement: PlannedFloor) => void
  /** Renames a floor by id; absent hides the inline rename affordance. */
  onRenameFloor?: (id: string, name: string) => void
}

const FLOOR_NAME_INPUT_ID = 'floor-switcher-name'

// Highest floor first so the list reads top-down like the building: upper floors
// above the ground floor, basements at the bottom. Equal elevations keep their
// given order, so the sort is stable on ties.
function byElevationDescending(floors: readonly FloorSummary[]): FloorSummary[] {
  return [...floors].sort((first, second) => second.elevation - first.elevation)
}

interface FloorTabsProps {
  floors: readonly FloorSummary[]
  activeFloorId: string | null
  onSelectFloor: (id: string) => void
}

// The floor selector, ordered top-down by elevation.
function FloorTabs({ floors, activeFloorId, onSelectFloor }: FloorTabsProps): ReactElement {
  return (
    <Segmented
      label="Floors"
      options={byElevationDescending(floors).map((floor) => ({
        value: floor.id,
        label: floor.name,
      }))}
      /* '' is the "no floor selected" sentinel: it matches no floor id, so no option reads active. */
      value={activeFloorId ?? ''}
      onSelect={onSelectFloor}
    />
  )
}

interface FloorRename {
  floorId: string
  startName: string
  draft: string
}

// The open rename stays with the floor it was started for. When that floor stops
// being the active one, the rename ends and a typed name is saved on it.
function useFloorRename({
  floors,
  activeFloorId,
  onRenameFloor,
}: Pick<FloorSwitcherProps, 'floors' | 'activeFloorId'> & {
  onRenameFloor: FloorSwitcherProps['onRenameFloor']
}) {
  const [rename, setRename] = useState<FloorRename | null>(null)
  const opener = useOpenerFocus<HTMLButtonElement>()
  useEffect(() => {
    if (rename === null) return
    const renamed = floors.find((floor) => floor.id === rename.floorId)
    if (renamed !== undefined && renamed.id === activeFloorId) return
    setRename(null)
    if (renamed !== undefined && rename.draft !== rename.startName) {
      onRenameFloor?.(renamed.id, rename.draft)
    }
  }, [rename, floors, activeFloorId, onRenameFloor])
  const closeRename = (): void => {
    opener.giveBack()
    setRename(null)
  }
  const commitRename = (): void => {
    if (rename !== null) {
      onRenameFloor?.(rename.floorId, rename.draft)
    }
    closeRename()
  }
  return { rename, setRename, commitRename, closeRename, renameButtonRef: opener.ref }
}

interface FloorRenameFormProps {
  draft: string
  onDraftChange: (draft: string) => void
  onCommit: () => void
  onCancel: () => void
}

// Inline editor for the active floor's name. Enter (form submit) commits the
// draft; Escape abandons it and restores the read-only switcher controls.
function FloorRenameForm({
  draft,
  onDraftChange,
  onCommit,
  onCancel,
}: FloorRenameFormProps): ReactElement {
  const inputRef = useFocusOnOpen()
  const submit = (event: FormEvent): void => {
    event.preventDefault()
    onCommit()
  }
  return (
    <form className="floor-switcher__rename" onSubmit={submit}>
      <Field htmlFor={FLOOR_NAME_INPUT_ID} label="Floor name">
        <input
          id={FLOOR_NAME_INPUT_ID}
          className="floor-switcher__rename-input"
          value={draft}
          ref={inputRef}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (isRepeatedEnter(event)) {
              event.preventDefault()
            }
            // An Escape that cancels an input method candidate is not a cancel of the rename.
            if (event.key === 'Escape' && !isComposingKey(event)) {
              onCancel()
            }
          }}
        />
      </Field>
      <Button type="submit">Save name</Button>
    </form>
  )
}

interface FloorSwitcherActionsProps {
  floors: readonly FloorSummary[]
  canRename: boolean
  onAddFloor: (placement: PlannedFloor) => void
  onStartRename: () => void
  renameButtonRef: Ref<HTMLButtonElement>
}

// The read-only switcher controls: rename the active floor (when supported), add
// an upper floor above the stack, or add a basement below it.
function FloorSwitcherActions({
  floors,
  canRename,
  onAddFloor,
  onStartRename,
  renameButtonRef,
}: FloorSwitcherActionsProps): ReactElement {
  return (
    <>
      {canRename ? (
        <Button ref={renameButtonRef} onClick={onStartRename} onKeyDown={holdBackHeldKey}>
          Rename floor
        </Button>
      ) : null}
      <Button onClick={() => onAddFloor(planUpperFloor(floors))}>Add floor</Button>
      <Button onClick={() => onAddFloor(planBasement(floors))}>Add basement</Button>
    </>
  )
}

export function FloorSwitcher({
  floors,
  activeFloorId,
  onSelectFloor,
  onAddFloor,
  onRenameFloor,
}: FloorSwitcherProps): ReactElement {
  const { rename, setRename, commitRename, closeRename, renameButtonRef } = useFloorRename({
    floors,
    activeFloorId,
    onRenameFloor,
  })
  const activeFloor = floors.find((floor) => floor.id === activeFloorId)
  return (
    <nav className="floor-switcher" aria-label="Floors">
      <FloorTabs floors={floors} activeFloorId={activeFloorId} onSelectFloor={onSelectFloor} />
      {rename && activeFloor ? (
        <FloorRenameForm
          draft={rename.draft}
          onDraftChange={(draft) => setRename({ ...rename, draft })}
          onCommit={commitRename}
          onCancel={closeRename}
        />
      ) : (
        <FloorSwitcherActions
          floors={floors}
          canRename={onRenameFloor !== undefined && activeFloor !== undefined}
          onAddFloor={onAddFloor}
          renameButtonRef={renameButtonRef}
          onStartRename={() => {
            if (activeFloor) {
              const { id, name } = activeFloor
              setRename({ floorId: id, startName: name, draft: name })
            }
          }}
        />
      )}
    </nav>
  )
}
