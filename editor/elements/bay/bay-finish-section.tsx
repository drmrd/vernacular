import { useMemo, type ReactElement } from 'react'
import {
  outdoorFacesOfStory,
  rawWallId,
  resolveSurfacePaint,
  type Bay,
  type WallSceneNode,
} from '../../../core'
import { SectionLabel, Segmented } from '../../design-system'
import { outdoorWallOf } from '../../plan/outdoor-wall'
import { OutsideFinishControls } from '../../plan/outside-finish-controls'
import type { ElementInspectorProps } from '../element-editor'
import { claddableFacets, type CladdableFacet } from './bay-facet-finish'
import { useShownBayFacet } from './use-shown-bay-facet'
import '../../plan/finish-section.css'

interface BayFacetSwitchProps {
  facets: readonly CladdableFacet[]
  shown: CladdableFacet
  onSelect: (facet: CladdableFacet) => void
}

function BayFacetSwitch({ facets, shown, onSelect }: BayFacetSwitchProps): ReactElement {
  return (
    <Segmented
      label="Bay facet"
      wrap
      options={facets.map(({ wallId, name }) => ({ value: wallId, label: name }))}
      value={shown.wallId}
      onSelect={(value) =>
        onSelect(facets.find(({ wallId }) => wallId === value) as CladdableFacet)
      }
    />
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
  const faces = useMemo(() => outdoorFacesOfStory(graph, floorId), [graph, floorId])
  const facets = claddableFacets(bay, faces)
  const shown = useShownBayFacet(facets, floorId)
  if (shown === undefined) return null
  const { facet, side, surface, selectSurface, selectFacet } = shown
  // The outdoor faces come from the walls of the graph, so the facet is one of them.
  const wall = graph.walls.find((node) => rawWallId(node) === facet.wallId) as WallSceneNode
  const outdoor = outdoorWallOf(wall, { project, graph, faces })
  const { hasCladding } = outdoor.story
  return (
    <section className="finish-section">
      <SectionLabel>Finish</SectionLabel>
      <BayFacetSwitch
        facets={facets}
        shown={facet}
        onSelect={(chosen) => selectFacet(chosen, { floorId, hasCladding })}
      />
      <OutsideFinishControls
        part="facet"
        face={{ wallId: facet.wallId, side }}
        {...{ outdoor, surface, dispatch }}
        onSelectSurface={selectSurface}
        treatmentFor={(ref) => resolveSurfacePaint(project, ref)}
        recent={[]}
      />
    </section>
  )
}
