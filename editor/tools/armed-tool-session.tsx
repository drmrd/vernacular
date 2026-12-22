import {
  createContext,
  memo,
  useContext,
  useLayoutEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react'
import { useActiveTool } from './active-tool-context'
import type { ToolSession } from './tool-entry'
import { useToolRegistry } from './tool-registry-context'

const ArmedToolSessionContext = createContext<ToolSession | undefined>(undefined)

interface SessionRunnerProps {
  readonly useSession: () => ToolSession
  readonly onSession: (session: ToolSession | undefined) => void
}

// Memoized, so the host's update with the new session does not run the tool's hook again.
const SessionRunner = memo(function SessionRunner({ useSession, onSession }: SessionRunnerProps) {
  const session = useSession()
  useLayoutEffect(() => {
    onSession(session)
    return () => onSession(undefined)
  }, [session, onSession])
  return null
})

/**
 * Runs the session hook of the armed tool beside the children, keyed by the tool, so a change of
 * tool ends the old session and starts the new one without remounting the children.
 */
export function ArmedToolSessionHost({ children }: { readonly children: ReactNode }): ReactElement {
  const { tool } = useActiveTool()
  const useSession = useToolRegistry().tool(tool)?.useSession
  const [session, setSession] = useState<ToolSession | undefined>(undefined)
  return (
    <>
      {useSession ? (
        <SessionRunner key={tool} useSession={useSession} onSession={setSession} />
      ) : null}
      <ArmedToolSessionContext.Provider value={session}>
        {children}
      </ArmedToolSessionContext.Provider>
    </>
  )
}

/** The session of the armed tool; undefined for a tool without one and outside a host. */
// eslint-disable-next-line react-refresh/only-export-components -- the hook is the read half of this host's public contract and ships beside it.
export function useArmedToolSession(): ToolSession | undefined {
  return useContext(ArmedToolSessionContext)
}
