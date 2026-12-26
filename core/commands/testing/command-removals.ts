// The probed objects that each sampled command removes from the extensions
// fixture, named as the test names them: the type and id of an object with an
// id, and the path from its owner for a nested object without one. A command
// that is not listed here removes nothing. A probed object that goes missing
// and is not declared here fails the test and is named in its message.

import * as chimneys from '../handlers/chimney-commands'
import * as dimensions from '../handlers/dimension-commands'
import * as elements from '../handlers/element-commands'
import * as scenes from '../handlers/environment-scene-commands'
import * as regions from '../handlers/finish-region-commands'
import * as lights from '../handlers/opening-light-commands'
import * as openings from '../handlers/opening-commands'
import * as palettes from '../handlers/palette-commands'
import * as porches from '../handlers/porch-commands'
import * as roofs from '../handlers/roof-commands'
import * as projects from '../handlers/project-commands'
import * as stairs from '../handlers/stair-commands'
import * as underlays from '../handlers/underlay-commands'
import { FIXTURE_IDS } from './extensions-fixture'
import { UPPER_REGION_ID } from './finish-region-fixture'

const ids = FIXTURE_IDS

/** Identities of the probed objects removed by each command type, keyed by command type. */
export const REMOVED_OBJECTS: Readonly<Record<string, readonly string[]>> = {
  [projects.REMOVE_FLOOR]: [`Floor#${ids.upperFloor}`, `FinishRegion#${UPPER_REGION_ID}`],
  [regions.REMOVE_FINISH_REGION]: [`FinishRegion#${ids.mainFinishRegion}`],
  [roofs.REMOVE_ROOF]: [`Roof#${ids.spareRoof}`],
  [porches.REMOVE_PORCH]: [`Porch#${ids.sparePorch}`],
  [stairs.REMOVE_STAIR]: [`Stair#${ids.spareStair}`],
  [chimneys.REMOVE_CHIMNEY]: [`Chimney#${ids.spareChimney}`],
  [palettes.REMOVE_PROJECT_PALETTE]: [`ProjectPalette#${ids.sparePalette}`],
  [scenes.REMOVE_ENVIRONMENT_SCENE]: [
    `EnvironmentScene#${ids.spareScene}`,
    `EnvironmentScene#${ids.spareScene}/weather`,
  ],
  [underlays.REMOVE_UNDERLAY]: [`Underlay#${ids.spareUnderlay}`],
  [openings.REMOVE_OPENING]: [`Opening#${ids.sideOpening}`],
  // Removing the side wall also removes the opening and the bay hosted by it, with the entry and
  // the window setting of each of the three facets of the bay.
  [elements.REMOVE_ELEMENTS]: [
    `Wall#${ids.sideWall}`,
    `Opening#${ids.sideOpening}`,
    `Stair#${ids.spareStair}`,
    `Chimney#${ids.spareChimney}`,
    `Roof#${ids.spareRoof}`,
    `Porch#${ids.sparePorch}`,
    `Bay#${ids.spareBay}`,
    ...[0, 1, 2].flatMap((facet) => [
      `Bay#${ids.spareBay}/facets[${String(facet)}]`,
      `Bay#${ids.spareBay}/facets[${String(facet)}]/window`,
    ]),
  ],
  // The opening light is a root key of the project, so its identity is its path.
  [lights.CLEAR_OPENING_LIGHT]: ['Project/openingLight'],
  [dimensions.REMOVE_DIMENSION]: [`Dimension#${ids.spareDimension}`],
}
