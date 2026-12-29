import type { ReactElement } from 'react'
import {
  exteriorRegionRef,
  rawWallId,
  resolveSurfacePaint,
  setSurfaceEntries,
  type Bay,
  type WallSceneNode,
} from '../../../core'
import { Button, SectionLabel, Segmented } from '../../design-system'
import { FinishStatus } from '../../plan/finish-status'
import { outsideFinishStatus } from '../../plan/finish-status-lines'
import { outdoorWallOf } from '../../plan/outdoor-wall'
import { OutsideAppliesTo, OutsideFinishControls } from '../../plan/outside-finish-controls'
import { useOutdoorFaces } from '../../plan/use-story-outdoor-faces'
import { useTakeOff } from '../../plan/use-take-off'
import { useWallFaceHighlight } from '../../plan/use-wall-face-highlight'
import type { ElementInspectorProps } from '../element-editor'
import {
  claddableFacets,
  matchingFacetEntries,
  heldOrFirstSide,
  type CladdableFacet,
  type ShownFacet,
} from './bay-facet-finish'
import { useShownBayFacet } from './use-shown-bay-facet'
import '../../plan/finish-section.css'

interface BayFacetSwitchProps {
  facets: readonly CladdableFacet[]
  shown: ShownFacet
  onSelect: (facet: CladdableFacet) => void
}

/** The switch between the facets of the bay. */
function BayFacetSwitch({ facets, shown, onSelect }: BayFacetSwitchProps): ReactElement {
  const facetOf = (value: string) => facets.find(({ wallId }) => wallId === value) as CladdableFacet
  const highlightOption = useWallFaceHighlight(
    exteriorRegionRef(shown.facet.wallId, shown.side),
    (value) => exteriorRegionRef(value, heldOrFirstSide(facetOf(value), shown.side)),
  )
  return (
    <Segmented
      label="Bay facet"
      wrap
      options={facets.map(({ wallId, name }) => ({ value: wallId, label: name }))}
      value={shown.facet.wallId}
      onSelect={(value) => onSelect(facetOf(value))}
      onHover={highlightOption}
    />
  )
}

interface ApplyFinishToAllFacetsProps extends Pick<ElementInspectorProps, 'project' | 'dispatch'> {
  bay: Bay
  shown: ShownFacet
}

/** The button that gives every facet of a bay the finish of the shown one, in one undo step. */
function ApplyFinishToAllFacets({
  bay,
  shown,
  project,
  dispatch,
}: ApplyFinishToAllFacetsProps): ReactElement {
  const changes = matchingFacetEntries(shown, bay, project.paint)
  return (
    <Button
      disabled={changes.length === 0}
      onClick={() => dispatch(setSurfaceEntries(changes, 'Apply finish to all facets'))}
    >
      Apply finish to all facets
    </Button>
  )
}

export interface BayFinishSectionProps extends Pick<
  ElementInspectorProps,
  'project' | 'graph' | 'dispatch'
> {
  bay: Bay
  floorId: string
}

/** The controls that clad one facet of a bay, or its whole story. A bay with no facet outdoors has
 *  none. */
export function BayFinishSection({
  bay,
  floorId,
  project,
  graph,
  dispatch,
}: BayFinishSectionProps): ReactElement | null {
  const faces = useOutdoorFaces(graph, floorId)
  const facets = claddableFacets(bay, faces)
  const shown = useShownBayFacet({ bay, floorId, walls: graph.walls, faces }, facets)
  const { sectionRef, takeOff } = useTakeOff()
  if (shown === undefined) return null
  const { facet, side, surface, selectSurface, selectFacet } = shown
  // The outdoor faces come from the walls of the graph, so the facet is one of them.
  const wall = graph.walls.find((node) => rawWallId(node) === facet.wallId) as WallSceneNode
  const outdoor = outdoorWallOf(wall, { project, graph, faces })
  const face = { wallId: facet.wallId, side }
  const target = { part: 'facet' as const, face, outdoor, surface }
  return (
    <section ref={sectionRef} className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <BayFacetSwitch
        facets={facets}
        shown={shown}
        onSelect={(chosen) => selectFacet(chosen, outdoor.story.hasCladding)}
      />
      <OutsideAppliesTo {...target} onSelectSurface={selectSurface} />
      <FinishStatus text={outsideFinishStatus(surface, outdoor.story)} />
      <OutsideFinishControls
        {...{ ...target, dispatch, takeOff }}
        treatmentFor={(ref) => resolveSurfacePaint(project, ref)}
        recent={[]}
      />
      {surface.kind !== 'story-exterior' && (
        <ApplyFinishToAllFacets {...{ bay, shown, project, dispatch }} />
      )}
    </section>
  )
}
