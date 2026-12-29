import {
  clearSurfacePaint,
  setSurfaceEntries,
  storyExteriorRef,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { Button } from '../design-system'
import type { StoryCladding } from './outdoor-wall'
import type { TakeOff } from './use-take-off'

export interface StoryCladdingActionsProps {
  /** The outside of the story. */
  surface: SurfaceRef
  /** The cladding that the story has. */
  treatment: SurfaceTreatment | undefined
  story: StoryCladding
  dispatch: (command: ProjectCommand) => void
  takeOff: TakeOff
}

function applyToStories(floorIds: readonly string[], treatment: SurfaceTreatment): ProjectCommand {
  return setSurfaceEntries(
    floorIds.map((floorId) => ({ surface: storyExteriorRef(floorId), treatment })),
    'Apply cladding to every story',
  )
}

function resetWalls(surfaces: readonly SurfaceRef[]): ProjectCommand {
  return setSurfaceEntries(
    surfaces.map((surface) => ({ surface })),
    'Reset walls to the cladding of their story',
  )
}

function ownCladdingsLine(count: number): string {
  return count === 1 ? '1 wall has its own cladding.' : `${count} walls have their own cladding.`
}

/** The actions that take the cladding of a story back, or spread it. */
export function StoryCladdingActions({
  surface,
  treatment,
  story,
  dispatch,
  takeOff,
}: StoryCladdingActionsProps) {
  const { otherFloorIds, ownCladdings, ownCladdingRefs } = story
  return (
    <>
      {treatment && (
        <Button onClick={() => takeOff(() => dispatch(clearSurfacePaint(surface)))}>
          Remove the story&apos;s cladding
        </Button>
      )}
      {otherFloorIds.length > 0 && (
        <Button
          disabled={treatment === undefined}
          onClick={() => treatment && dispatch(applyToStories(otherFloorIds, treatment))}
        >
          Apply to every story
        </Button>
      )}
      {ownCladdings > 0 && (
        <>
          <p className="finish-section__hint">{ownCladdingsLine(ownCladdings)}</p>
          <Button onClick={() => takeOff(() => dispatch(resetWalls(ownCladdingRefs)))}>
            {treatment
              ? "Reset the walls to the story's cladding"
              : "Remove the walls' own cladding"}
          </Button>
        </>
      )}
    </>
  )
}
