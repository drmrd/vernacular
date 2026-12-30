import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react'
import { type FinishRegion, type FinishRegionPart, type FinishRegionProblem } from '../../core'
import { Button, isRepeatedEnter } from '../design-system'
import { areaNameOf, type StartingShape } from '../paint/finish-area-shapes'
import { AddShapeMenu } from './add-shape-menu'
import { FinishAreaFields, type FinishAreaFieldsProps } from './finish-area-fields'
import type { NamedWall } from './finish-area-walls'
import { spansOnWalls } from './one-wall-spans'
import './finish-section.css'
import './finish-areas-section.css'

interface ListedArea extends Pick<FinishAreaFieldsProps, 'backdropOf' | 'ceilingBackdrop'> {
  region: FinishRegion
  problems: readonly FinishRegionProblem[]
}

export interface FinishAreasSectionProps extends Omit<
  FinishAreaFieldsProps,
  'region' | 'problems' | 'backdropOf' | 'ceilingBackdrop' | 'focusAfterChange'
> {
  /** The areas with a part on the chosen surface, topmost first, each with its problems. */
  areas: readonly ListedArea[]
  activeAreaId: string | undefined
  /** Whether an area has a finish. Without it, no area reads as unfinished. */
  isFinished?: (region: FinishRegion) => boolean
  onChoose: (id: string) => void
  onAdd: (shape: StartingShape) => void
  /** Moves an area up the list, toward the topmost one, for 1, and down for -1. */
  onMove: (id: string, by: 1 | -1) => void
  onRemove: (id: string) => void
}

const REMOVAL_KEYS: ReadonlySet<string> = new Set(['Delete', 'Backspace'])

/** Keeps the keys that would remove the selected element of the plan from the window. A held Enter
 *  presses one button, because a removal gives the focus to the button beside it (ADR-0328). */
function answerKey(event: KeyboardEvent): void {
  if (REMOVAL_KEYS.has(event.key)) event.stopPropagation()
  if (isRepeatedEnter(event)) event.preventDefault()
}

const ADD_CONTROL = 'add'

/** The controls to give the focus to, in the order to try them, once the list has changed. */
type NextFocus = (ids: readonly string[]) => readonly string[]

/** Gives the focus to the first control that is there. */
function focusFirst(section: HTMLElement | null, controls: readonly string[]): void {
  const elements = [...(section?.querySelectorAll<HTMLElement>('[data-area-control]') ?? [])]
  const found = controls.flatMap((name) =>
    elements.filter(({ dataset }) => dataset.areaControl === name),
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

/** Whether a part names a wall of the list. A band that does is drawn there when another is lost. */
function isOnNamedWall(part: FinishRegionPart, walls: readonly NamedWall[]): boolean {
  return 'run' in part && spansOnWalls(part.run, walls).length > 0
}

/** Whether no part of an area is drawn. */
function isNotDrawn({ region, problems }: ListedArea, walls: readonly NamedWall[]): boolean {
  return region.parts.every(
    (part, index) =>
      problems.some(({ partIndex }) => partIndex === index) && !isOnNamedWall(part, walls),
  )
}

interface AreaRowProps extends Pick<FinishAreasSectionProps, 'onChoose' | 'onMove' | 'onRemove'> {
  area: ListedArea
  isChosen: boolean
  isNotDrawn: boolean
  isUnfinished: boolean
  isFirst: boolean
  isLast: boolean
}

function AreaRow(props: AreaRowProps) {
  const { area, isChosen, isNotDrawn, isUnfinished, isFirst, isLast, ...actions } = props
  const { id } = area.region
  const name = areaNameOf(area.region)
  return (
    <li className="finish-areas__row">
      <Button
        className="finish-areas__name"
        aria-pressed={isChosen}
        data-area-control={`choose ${id}`}
        onClick={() => actions.onChoose(id)}
      >
        {name}
        {isNotDrawn && <span className="finish-section__hint"> not drawn</span>}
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
    focusAfterChange,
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
  'areas' | 'walls' | 'onChoose' | 'onMove' | 'onRemove'
> {
  chosen: ListedArea | undefined
  isUnfinished: (region: FinishRegion) => boolean
}

function AreaList({ areas, walls, chosen, isUnfinished, ...actions }: AreaListProps) {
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
      {areas.map((area, index) => (
        <AreaRow
          key={area.region.id}
          area={area}
          isChosen={area === chosen}
          isNotDrawn={isNotDrawn(area, walls)}
          isUnfinished={isUnfinished(area.region)}
          isFirst={index === 0}
          isLast={index === areas.length - 1}
          {...actions}
        />
      ))}
    </ul>
  )
}

interface ChosenAreaProps extends FinishAreaFieldsProps {
  isUnfinished: boolean
}

function ChosenArea({ isUnfinished, ...fields }: ChosenAreaProps) {
  return (
    <>
      <FinishAreaFields {...fields} />
      {isUnfinished && (
        <p className="finish-section__hint">Choose a color or a covering for this area.</p>
      )}
    </>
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
  const actions = useFocusedActions({ areas, onAdd, onMove, onRemove })
  const { sectionRef, focusAfterChange, add, move, remove } = actions
  const isUnfinished = (region: FinishRegion): boolean => isFinished?.(region) === false
  const chosen = areas.find(({ region }) => region.id === activeAreaId)
  return (
    <div ref={sectionRef} className="finish-areas" onKeyDown={answerKey}>
      <AreaList
        {...{ areas, chosen, isUnfinished, onChoose }}
        walls={fields.walls}
        onMove={move}
        onRemove={remove}
      />
      <AddShapeMenu label="Add an area" areaControl={ADD_CONTROL} shapes={shapes} onAdd={add} />
      {chosen !== undefined && (
        <ChosenArea
          {...fields}
          {...chosen}
          key={`${fields.on} ${chosen.region.id}`}
          shapes={shapes}
          isUnfinished={isUnfinished(chosen.region)}
          focusAfterChange={(controls) => focusAfterChange(() => [...controls, ADD_CONTROL])}
        />
      )}
    </div>
  )
}
