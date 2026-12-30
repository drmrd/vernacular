import {
  withFacetsForCount,
  withFacetWindows,
  type FacetWindowChange,
} from '../../bay/bay-facet-windows'
import { finishRegionsAfterReshape } from '../../bay/bay-facet-areas'
import { isPaintOfLostFacet, paintAfterReshape } from '../../bay/bay-facet-paint'
import {
  facetsAtThePlaceOf,
  facetsWithTheNumberOf,
  type FacetPlaces,
} from '../../bay/bay-facet-place'
import { facetLengths } from '../../bay/bay-facets'
import { floorAsDrawn } from '../../bay/bay-placement'
import type { BayReshape } from '../../bay/bay-reshape'
import { checkBayPlace, checkBaySupport } from '../../bay/bay-rules'
import { checkBayWindows, checkBayWindowsChange, hostedOn } from '../../bay/bay-window-rules'
import { requireNoRefusal } from '../../bay/bay-rejection'
import { convertedAtFace, convertedToBayType } from '../../bay/convert-bay-type'
import { requireRule } from '../../model/require-rule'
import { requireNoBayIdTaken } from '../../model/taken-ids'
import type { Bay } from '../../model/bay'
import type { Floor, Project } from '../../model/types'
import { effectiveWallThickness } from '../../scene/construction-profile'
import type { CommandHandler } from '../command'
import type { CommandRegistrar } from '../command-registry'
import {
  ADD_BAY,
  MOVE_BAY,
  SET_BAY,
  SET_BAY_FACET_WINDOWS,
  SET_BAY_TYPE,
  type AddBayParams,
  type BayCommands,
  type BayChanges,
  type MoveBayParams,
  type SetBayFacetWindowsParams,
  type SetBayParams,
  type SetBayTypeParams,
} from './bay-commands'
import { checkBayChange, slidBackIfItTakesNewWall } from './changed-bay-rules'
import { mapTargetFloor } from './map-target-floor'
import { removePaintKeys } from './remove-paint-keys'
import { requireFloor } from './require-floor'

// A floor that had no `bays` key loses it again on undo.
const addBayHandler: CommandHandler<Project, AddBayParams> = {
  apply(state, { floorId, bay }) {
    const floor = requireFloor(state, floorId)
    requireNoBayIdTaken(state, bay.id)
    requireNoRefusal(checkBayPlace(bay, floorAsDrawn(floor)))
    requireNoRefusal(checkBaySupport(bay, floor, state.floors))
    requireNoRefusal(checkBayWindows(hostedOn(bay, floor)))
    mapTargetFloor(state, floorId, (target) => ({ ...target, bays: [...(target.bays ?? []), bay] }))
  },
}

function requireBay(floor: Floor, bayId: string): Bay {
  const bay = floor.bays?.find((candidate) => candidate.id === bayId)
  requireRule(
    bay !== undefined,
    'bay/not-on-floor',
    `Bay ${bayId} does not exist on floor ${floor.id}`,
  )
  return bay as Bay
}

/** Changes the first bay with the id. A damaged file can hold two bays with one id. */
function changeBay(
  state: Project,
  { floorId, bayId }: { floorId: string; bayId: string },
  change: (bay: Bay, floor: Floor) => Bay,
): void {
  const floor = requireFloor(state, floorId)
  const before = requireBay(floor, bayId)
  const changed = change(before, floor)
  mapTargetFloor(state, floorId, (target) => ({
    ...target,
    bays: (target.bays ?? []).map((bay) => (bay === before ? changed : bay)),
  }))
}

/**
 * Changes the sizes, the place, or the type of a bay. A change that takes new wall is stored at the
 * place where the bay is drawn. A change to fewer facets drops the paint of the facets that go.
 */
function reshapeBay(
  state: Project,
  ids: { floorId: string; bayId: string },
  reshape: (bay: Bay, floor: Floor) => Bay,
): void {
  const before = state.floors
  changeBay(state, ids, (bay, floor) => {
    const reshaped = reshape(bay, floor)
    requireNoRefusal(checkBayChange(bay, reshaped, { floor, floors: state.floors }))
    return reshaped
  })
  removePaintKeys(state, isPaintOfLostFacet(before, state.floors))
}

function withChanges(bay: Bay, changes: BayChanges): Bay {
  const values = Object.entries({ ...bay, ...changes }).filter(([, value]) => value !== null)
  return Object.fromEntries(values) as unknown as Bay
}

/** Moves the finish areas on the facets of a bay that takes a new shape (ADR-0306). */
function moveFinishAreas(state: Project, reshape: BayReshape, placesOf: FacetPlaces): void {
  const { floors, finishRegions } = state
  // A project with no areas must not get the key.
  if (finishRegions === undefined) return
  state.finishRegions = finishRegionsAfterReshape({ floors, finishRegions }, reshape, placesOf)
}

// A facet window may stop fitting here: derivation then moves or narrows it (ADR-0280).
const setBayHandler: CommandHandler<Project, SetBayParams> = {
  apply(state, params) {
    reshapeBay(state, params, (bay, floor) => {
      const changed = withFacetsForCount(bay, withChanges(bay, params.changes))
      moveFinishAreas(state, { before: bay, after: changed }, facetsWithTheNumberOf)
      return slidBackIfItTakesNewWall(bay, changed, floor)
    })
  },
}

const moveBayHandler: CommandHandler<Project, MoveBayParams> = {
  apply(state, params) {
    reshapeBay(state, params, (bay) => ({ ...bay, position: params.position }))
  },
}

function requireFacetsOnce(bay: Bay, changes: readonly FacetWindowChange[]): void {
  const lengths = facetLengths(bay)
  const named = new Set<number>()
  for (const { facet } of changes) {
    requireRule(
      lengths[facet] !== undefined,
      'bay/no-such-facet',
      `Bay ${bay.id} has no facet ${facet}`,
    )
    requireRule(
      !named.has(facet),
      'bay/facet-named-once',
      `The change names facet ${facet} more than once`,
    )
    named.add(facet)
  }
}

// A window that the command does not name may no longer fit its facet, which refuses nothing here.
function requireNoWindowMadeWorse(
  bay: Bay,
  floor: Floor,
  changes: readonly FacetWindowChange[],
): void {
  requireNoRefusal(
    checkBayWindowsChange(
      hostedOn(bay, floor),
      hostedOn(withFacetWindows(bay, changes), floor),
      changes.map(({ facet }) => facet),
    ),
  )
}

const setBayFacetWindowsHandler: CommandHandler<Project, SetBayFacetWindowsParams> = {
  apply(state, params) {
    changeBay(state, params, (bay, floor) => {
      requireFacetsOnce(bay, params.facets)
      requireNoWindowMadeWorse(bay, floor, params.facets)
      return withFacetWindows(bay, params.facets)
    })
  },
}

// A bay whose wall is gone has no face to read, so it keeps its depths as stored.
function withBayType(bay: Bay, floor: Floor, { type, face = 'outer' }: SetBayTypeParams): Bay {
  const hostWall = floor.walls.find((wall) => wall.id === bay.hostWallId)
  return hostWall === undefined
    ? convertedToBayType(bay, type)
    : convertedAtFace(bay, type, { hostThickness: effectiveWallThickness(hostWall), face })
}

const setBayTypeHandler: CommandHandler<Project, SetBayTypeParams> = {
  apply(state, params) {
    reshapeBay(state, params, (bay, floor) => {
      const converted = withBayType(bay, floor, params)
      // The paint moves here because `reshapeBay` then removes the keys past the new facet count,
      // and the dispatcher takes the assignment back when a rule refuses the change.
      const paint = paintAfterReshape(state, bay, converted)
      if (paint !== state.paint) state.paint = paint
      moveFinishAreas(state, { before: bay, after: converted }, facetsAtThePlaceOf)
      return slidBackIfItTakesNewWall(bay, converted, floor)
    })
  },
}

export function registerBayCommands(registry: CommandRegistrar<Project, BayCommands>): void {
  registry.register(ADD_BAY, addBayHandler)
  registry.register(SET_BAY, setBayHandler)
  registry.register(MOVE_BAY, moveBayHandler)
  registry.register(SET_BAY_FACET_WINDOWS, setBayFacetWindowsHandler)
  registry.register(SET_BAY_TYPE, setBayTypeHandler)
}
