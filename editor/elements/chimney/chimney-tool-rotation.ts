import {
  createContext,
  createElement,
  useContext,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react'
import { useActiveTool } from '../../tools/active-tool-context'

const UNTURNED = 0

export interface ChimneyToolRotation {
  /** The rotation, in radians, that the Chimney tool gives a stack that no wall turns. */
  readonly rotation: number
  readonly setRotation: (rotation: number) => void
}

// A bare plan render (a story or an isolated test) has no provider, so its stacks stay unturned.
const ChimneyToolRotationContext = createContext<ChimneyToolRotation>({
  rotation: UNTURNED,
  setRotation: () => {},
})

/** Holds the rotation the Chimney tool places with; a change of tool returns it to zero. */
export function ChimneyToolProvider({ children }: { readonly children: ReactNode }): ReactElement {
  const { tool } = useActiveTool()
  const [rotation, setRotation] = useState(UNTURNED)
  const [rotationTool, setRotationTool] = useState(tool)
  if (rotationTool !== tool) {
    setRotationTool(tool)
    setRotation(UNTURNED)
  }
  const value = useMemo(() => ({ rotation, setRotation }), [rotation])
  return createElement(ChimneyToolRotationContext.Provider, { value }, children)
}

export function useChimneyToolRotation(): ChimneyToolRotation {
  return useContext(ChimneyToolRotationContext)
}
