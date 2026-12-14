import { useActiveFloorId, useEditorSession, useSceneGraph, useSelection } from '../../bridge'
import { useElementKinds } from '../plan/element-kinds-context'
import type { CommandContext } from './command'

/** The context a command runs against, read from the editor hooks. */
export function useCommandContext(openPalette: () => void): CommandContext {
  const session = useEditorSession()
  const selection = useSelection()
  const activeFloorId = useActiveFloorId()
  const graph = useSceneGraph()
  const kinds = useElementKinds()
  return { session, selection, graph, kinds, activeFloorId, openPalette }
}
