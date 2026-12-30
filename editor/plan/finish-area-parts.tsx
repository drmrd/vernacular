import {
  isSameFace,
  type FinishRegion,
  type FinishRegionPart,
  type FinishRegionProblem,
  type FinishRegionScope,
  type WallFaceId,
} from '../../core'
import { Button } from '../design-system'
import type { CeilingPlan } from '../paint/ceiling-plan'
import type { StartingShape } from '../paint/finish-area-shapes'
import { AddShapeMenu } from './add-shape-menu'
import type { NamedWall } from './finish-area-walls'
import { spansOnWalls } from './one-wall-spans'
import './finish-section.css'
import './finish-areas-section.css'

export interface FinishAreaPartsProps {
  region: FinishRegion
  /** The index of the part whose fields are shown. */
  chosen: number
  /** The parts of the area that are not drawn. */
  problems: readonly FinishRegionProblem[]
  /** The shapes that a new part can start as. */
  shapes: readonly StartingShape[]
  walls: readonly NamedWall[]
  /** The ceiling of the room. Absent outdoors. */
  ceiling?: CeilingPlan | undefined
  /** The wall that a shape of one wall starts on when the first part is on no wall of the list.
   *  Absent, that is the first one of the list. */
  startFace?: WallFaceId | undefined
  onChoose: (index: number) => void
  onChange: (parts: readonly FinishRegionPart[]) => void
  /** Gives the focus to the first of these controls that is there once the parts have changed. */
  focusAfterChange: (controls: readonly string[]) => void
}

/* eslint-disable @typescript-eslint/naming-convention -- the keys are kinds of scope and of part,
   which are data. */
const LOST_WALL_LINES: Record<FinishRegionScope['kind'], string> = {
  room: 'This part names a wall that is not in this room, so it is not drawn there.',
  'story-exterior':
    'This part names a wall that has no outside face on this story, so it is not drawn there.',
}
const PART_WORDS: Record<FinishRegionPart['kind'], string> = {
  band: 'a band on the walls',
  outline: 'a shape on a wall',
  'ceiling-band': 'a strip on the ceiling',
  'ceiling-side': 'a side of the ceiling',
  'ceiling-outline': 'a panel on the ceiling',
}
/* eslint-enable @typescript-eslint/naming-convention */

const ADD_PART_CONTROL = 'add part'

function partControl(index: number): string {
  return `part ${index}`
}

/** The first wall of the list that the first part of an area names. A band on all walls names none. */
function firstWallOf(
  [part]: readonly FinishRegionPart[],
  walls: readonly NamedWall[],
): WallFaceId | undefined {
  if (part?.kind === 'outline') return walls.find(({ face }) => isSameFace(face, part))?.face
  return part && 'run' in part ? spansOnWalls(part.run, walls)[0] : undefined
}

function PartChoice({
  region: { parts },
  chosen,
  onChoose,
}: Pick<FinishAreaPartsProps, 'region' | 'chosen' | 'onChoose'>) {
  return (
    <fieldset>
      <legend>Part</legend>
      {parts.map(({ kind }, index) => (
        <Button
          key={index}
          className="finish-areas__part"
          aria-label={`Part ${index + 1}, ${PART_WORDS[kind]}`}
          aria-pressed={index === chosen}
          data-area-control={partControl(index)}
          onClick={() => onChoose(index)}
        >
          {index + 1}
        </Button>
      ))}
    </fieldset>
  )
}

type PartChangesInput = Pick<
  FinishAreaPartsProps,
  | 'region'
  | 'chosen'
  | 'walls'
  | 'ceiling'
  | 'startFace'
  | 'onChoose'
  | 'onChange'
  | 'focusAfterChange'
>

/** The changes of the list of parts, each with the part that is chosen after it. */
function partChanges(input: PartChangesInput) {
  const { region, chosen, walls, ceiling, startFace, onChoose, onChange, focusAfterChange } = input
  const { parts } = region
  function change(next: readonly FinishRegionPart[], nextChosen: number): void {
    onChoose(nextChosen)
    // An area of one part has no choice of a part, so the focus goes to the control beside it.
    focusAfterChange([partControl(nextChosen), ADD_PART_CONTROL])
    onChange(next)
  }
  return {
    add(shape: StartingShape): void {
      const face = firstWallOf(parts, walls) ?? startFace
      const run = parts[0] && 'run' in parts[0] ? { run: parts[0].run } : {}
      const partsOfShape = shape.addedParts ?? shape.parts
      const added = partsOfShape({ faces: walls, ceiling, ...run, ...(face && { face }) })
      change([...parts, ...added], parts.length)
    },
    removeChosen(): void {
      const next = parts.filter((_, index) => index !== chosen)
      change(next, Math.max(chosen - 1, 0))
    },
  }
}

/** The choice of a part of an area, and the controls that add a part and remove the chosen one. */
export function FinishAreaParts({ problems, shapes, ...props }: FinishAreaPartsProps) {
  const { region, chosen, onChoose } = props
  const { add, removeChosen } = partChanges(props)
  const hasSeveral = region.parts.length > 1
  const hasProblem = (kind: FinishRegionProblem['problem']): boolean =>
    problems.some(({ partIndex, problem }) => partIndex === chosen && problem === kind)
  return (
    <>
      {hasSeveral && <PartChoice {...{ region, chosen, onChoose }} />}
      <div className="finish-areas__row">
        <AddShapeMenu
          label="Add a part"
          areaControl={ADD_PART_CONTROL}
          shapes={shapes}
          onAdd={add}
        />
        {hasSeveral && <Button onClick={removeChosen}>Remove this part</Button>}
      </div>
      {hasProblem('wall-not-in-scope') && (
        <p className="finish-section__hint">{LOST_WALL_LINES[region.scope.kind]}</p>
      )}
      {hasProblem('outline-crosses-itself') && (
        <p className="finish-section__hint">This shape crosses itself, so it is not drawn.</p>
      )}
      {hasProblem('too-few-corners') && (
        <p className="finish-section__hint">
          This shape has fewer than three corners, so it is not drawn.
        </p>
      )}
    </>
  )
}
