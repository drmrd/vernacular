import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react'
import type { FinishRegion, FinishRegionProblem } from '../../core'
import { Button, useMenuButton } from '../design-system'
import '../design-system/menu-surface.css'
import { areaNameOf, type StartingShape } from '../paint/finish-area-shapes'
import { FinishAreaFields, type FinishAreaFieldsProps } from './finish-area-fields'
import './finish-section.css'
import './finish-areas-section.css'

export interface FinishAreasSectionProps extends Omit<FinishAreaFieldsProps, 'region'> {
  /** The areas with a part on the chosen surface, topmost first, each with its problems. */
  areas: readonly { region: FinishRegion; problems: readonly FinishRegionProblem[] }[]
  activeAreaId: string | undefined
  shapes: readonly StartingShape[]
  /** Whether an area has a finish. Without it, no area reads as unfinished. */
  isFinished?: (region: FinishRegion) => boolean
  onChoose: (id: string) => void
  onAdd: (shape: StartingShape) => void
  /** Moves an area up the list, toward the topmost one, for 1, and down for -1. */
  onMove: (id: string, by: 1 | -1) => void
  onRemove: (id: string) => void
}

const REMOVAL_KEYS: ReadonlySet<string> = new Set(['Delete', 'Backspace'])

/** Keeps the keys that would remove the selected element of the plan from the window. */
function keepRemovalKeys(event: KeyboardEvent): void {
  if (REMOVAL_KEYS.has(event.key)) event.stopPropagation()
}

const ADD_CONTROL = 'add'

/** The controls to give the focus to, in the order to try them, once the list has changed. */
type NextFocus = (ids: readonly string[]) => readonly string[]

function focusFirst(section: HTMLElement | null, controls: readonly string[]): void {
  const elements = [...(section?.querySelectorAll<HTMLElement>('[data-area-control]') ?? [])]
  const found = controls.flatMap((control) =>
    elements.filter(({ dataset }) => dataset.areaControl === control),
  )
  found[0]?.focus()
}

/** Moves the focus when the list changes, because the control that changed it can be gone. */
function useFocusAfterChange(
  sectionRef: RefObject<HTMLElement | null>,
  areas: FinishAreasSectionProps['areas'],
): (next: NextFocus) => void {
  const nextFocus = useRef<NextFocus | undefined>(undefined)
  useEffect(() => {
    const controls = nextFocus.current?.(areas.map(({ region }) => region.id)) ?? []
    nextFocus.current = undefined
    focusFirst(sectionRef.current, controls)
  }, [sectionRef, areas])
  return (next) => {
    nextFocus.current = next
  }
}

function AddArea({ shapes, onAdd }: Pick<FinishAreasSectionProps, 'shapes' | 'onAdd'>) {
  const menu = useMenuButton<HTMLDivElement>()
  function answerKey(event: KeyboardEvent): void {
    menu.menuProps.onKeyDown(event)
    // Escape closes the list and does not also clear the selection of the plan.
    if (event.key === 'Escape') event.stopPropagation()
  }
  return (
    <div ref={menu.containerRef}>
      <Button data-area-control={ADD_CONTROL} {...menu.triggerProps}>
        Add an area
      </Button>
      {menu.open && (
        <ul className="ds-menu-surface" {...menu.menuProps} onKeyDown={answerKey}>
          {shapes.map((shape) => (
            <li key={shape.id} role="none">
              <Button
                role="menuitem"
                className="ds-menu-surface__row finish-areas__shape"
                onClick={() => {
                  onAdd(shape)
                  menu.close()
                }}
              >
                <span>{shape.label}</span>
                <span className="finish-section__hint">{shape.description}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

interface AreaRowProps extends Pick<FinishAreasSectionProps, 'onChoose' | 'onMove' | 'onRemove'> {
  region: FinishRegion
  isChosen: boolean
  isUnfinished: boolean
  isFirst: boolean
  isLast: boolean
}

function AreaRow({ region, isChosen, isUnfinished, isFirst, isLast, ...actions }: AreaRowProps) {
  const { id } = region
  const name = areaNameOf(region)
  return (
    <li className="finish-areas__row">
      <Button
        className="finish-areas__name"
        aria-pressed={isChosen}
        data-area-control={`choose ${id}`}
        onClick={() => actions.onChoose(id)}
      >
        {name}
      </Button>
      {isUnfinished && <span className="finish-section__hint">no finish yet</span>}
      {!isFirst && (
        <Button
          aria-label={`Move ${name} up`}
          data-area-control={`up ${id}`}
          onClick={() => actions.onMove(id, 1)}
        >
          Up
        </Button>
      )}
      {!isLast && (
        <Button
          aria-label={`Move ${name} down`}
          data-area-control={`down ${id}`}
          onClick={() => actions.onMove(id, -1)}
        >
          Down
        </Button>
      )}
      <Button aria-label={`Remove ${name}`} onClick={() => actions.onRemove(id)}>
        Remove
      </Button>
    </li>
  )
}

/** The actions of the section, each with the control that has the focus after it. */
function useFocusedActions({
  areas,
  onAdd,
  onMove,
  onRemove,
}: Pick<FinishAreasSectionProps, 'areas' | 'onAdd' | 'onMove' | 'onRemove'>) {
  const sectionRef = useRef<HTMLDivElement>(null)
  const focusAfterChange = useFocusAfterChange(sectionRef, areas)
  const ids = areas.map(({ region }) => region.id)
  return {
    sectionRef,
    add(shape: StartingShape): void {
      focusAfterChange((next) => next.filter((id) => !ids.includes(id)).map((id) => `choose ${id}`))
      onAdd(shape)
    },
    move(id: string, by: 1 | -1): void {
      const buttons = [`up ${id}`, `down ${id}`]
      // At an end of the list the button that was pressed is gone, and the other one is left.
      focusAfterChange(() => (by === 1 ? buttons : buttons.reverse()))
      onMove(id, by)
    },
    remove(id: string): void {
      const index = ids.indexOf(id)
      const neighbors = [...ids.slice(index + 1), ...ids.slice(0, index).reverse()]
      focusAfterChange(() => [...neighbors.map((other) => `choose ${other}`), ADD_CONTROL])
      onRemove(id)
    },
  }
}

interface AreaListProps extends Pick<
  FinishAreasSectionProps,
  'areas' | 'onChoose' | 'onMove' | 'onRemove'
> {
  chosen: FinishRegion | undefined
  isUnfinished: (region: FinishRegion) => boolean
}

function AreaList({ areas, chosen, isUnfinished, ...actions }: AreaListProps) {
  if (areas.length === 0) {
    return (
      <p className="finish-section__hint">
        An area is a part of the walls or the ceiling with its own finish, such as a wainscot, a
        stripe, or an accent.
      </p>
    )
  }
  return (
    <ul className="finish-areas__list" aria-label="Areas">
      {areas.map(({ region }, index) => (
        <AreaRow
          key={region.id}
          region={region}
          isChosen={region === chosen}
          isUnfinished={isUnfinished(region)}
          isFirst={index === 0}
          isLast={index === areas.length - 1}
          {...actions}
        />
      ))}
    </ul>
  )
}

/** The areas of a room or of the outside of a story, and the fields of the chosen one. */
export function FinishAreasSection({
  areas,
  activeAreaId,
  shapes,
  isFinished,
  onChoose,
  onAdd,
  onMove,
  onRemove,
  ...fields
}: FinishAreasSectionProps) {
  const { sectionRef, add, move, remove } = useFocusedActions({ areas, onAdd, onMove, onRemove })
  const isUnfinished = (region: FinishRegion): boolean => isFinished?.(region) === false
  const chosen = areas.find(({ region }) => region.id === activeAreaId)?.region
  return (
    <div ref={sectionRef} className="finish-areas" onKeyDown={keepRemovalKeys}>
      <AreaList {...{ areas, chosen, isUnfinished, onChoose }} onMove={move} onRemove={remove} />
      <AddArea shapes={shapes} onAdd={add} />
      {chosen !== undefined && <FinishAreaFields {...fields} key={chosen.id} region={chosen} />}
      {chosen !== undefined && isUnfinished(chosen) && (
        <p className="finish-section__hint">Choose a color or a covering for this area.</p>
      )}
    </div>
  )
}
