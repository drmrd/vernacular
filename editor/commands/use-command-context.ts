import { useActiveFloorId, useEditorSession, useSceneGraph, useSelection } from '../../bridge'
import { useElementKinds } from '../plan/element-kinds-context'
import { useArmedToolKeepsSelection } from '../tools/use-armed-tool-keeps-selection'
import type { CommandContext } from './command'

/** The context a command runs against, read from the editor hooks. */
export function useCommandContext(openPalette: () => void): CommandContext {
  const session = useEditorSession()
  const selection = useSelection()
  const activeFloorId = useActiveFloorId()
  const graph = useSceneGraph()
  const kinds = useElementKinds()
  const armedToolKeepsSelection = useArmedToolKeepsSelection()
  return {
    session,
    selection,
    graph,
    kinds,
    activeFloorId,
    armedToolKeepsSelection,
    openPalette,
  }
}
