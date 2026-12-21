import { bayForm } from '../bay/bay-facets'
import { numberedLabel, type ElementLabel } from '../elements/element-label'
import type { BaySceneNode } from './bay-scene-node'

/** A bow is a Bow window, and every other bay a Bay window, in one count across all bays. */
export const bayLabel: ElementLabel<BaySceneNode> = (node, index) =>
  numberedLabel(bayForm(node.values) === 'bow' ? 'Bow window' : 'Bay window', index)
