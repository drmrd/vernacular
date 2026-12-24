import { useLayoutEffect, type RefObject } from 'react'
import { useArmedToolSession } from '../tools/armed-tool-session'
import type { ToolEntry, ToolPointerHandlers } from '../tools/tool-entry'

export interface ActiveToolPointerHostProps {
  readonly entry: ToolEntry | undefined
  readonly handlersRef: RefObject<ToolPointerHandlers>
}

const NO_HANDLERS: ToolPointerHandlers = {}

/**
 * Runs the active tool entry's pointer-handler hook and hands its result to the
 * plan's pointer chain through the ref. The caller keys this host by the tool id,
 * so a tool switch remounts it and the hook order never changes within a mount. A tool with a
 * session gives the plan the session's plan handlers instead.
 */
export function ActiveToolPointerHost({ entry, handlersRef }: ActiveToolPointerHostProps): null {
  const session = useArmedToolSession()
  const handlers = entry?.usePointerHandlers?.() ?? session?.plan ?? NO_HANDLERS
  useLayoutEffect(() => {
    handlersRef.current = handlers
  }, [handlers, handlersRef])
  return null
}
