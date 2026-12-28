import { useContext } from 'react'
import {
  useActiveFloorId,
  useCatalogNames,
  useEditorSession,
  useSceneGraph,
  useSelection,
} from '../../bridge'
import { elementLabels } from '../../core'
import { useElementKinds } from '../plan/element-kinds-context'
import { ActiveToolContext, DEFAULT_TOOL } from '../tools/active-tool-context'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { useArmedToolKeepsSelection } from '../tools/use-armed-tool-keeps-selection'
import type { CommandContext } from './command'
import { deletedSentence } from './deleted-sentence'

/** The context a command runs against, read from the editor hooks. */
export function useCommandContext(openPalette: () => void): CommandContext {
  const session = useEditorSession()
  const selection = useSelection()
  const activeFloorId = useActiveFloorId()
  const graph = useSceneGraph()
  const kinds = useElementKinds()
  const armedToolKeepsSelection = useArmedToolKeepsSelection()
  const assetNames = useCatalogNames()
  const { show } = useToolFeedback()
  const tool = useContext(ActiveToolContext)?.tool ?? DEFAULT_TOOL
  return {
    session,
    selection,
    graph,
    kinds,
    activeFloorId,
    armedToolKeepsSelection,
    openPalette,
    // Labeled only on a delete, from the graph that still holds the deleted elements.
    announceDeleted: (elements) => {
      // Feedback from elsewhere would replace that of the armed tool, such as the corners of an outline.
      if (tool !== DEFAULT_TOOL) return
      const labels = elementLabels(graph, kinds, { assetNames })
      show({ announcement: deletedSentence(elements, labels) })
    },
  }
}
