import { useMemo, useState, type ReactNode } from 'react'
import {
  DEFAULT_ROOF_TOOL_SHAPE,
  RoofToolShapeContext,
  type RoofToolShape,
} from './roof-tool-shape-context'

// The shape lives above the tool, so it lasts while the session does and not just while the tool is armed.
export function RoofToolShapeProvider({ children }: { children: ReactNode }) {
  const [shape, setShape] = useState<RoofToolShape>(DEFAULT_ROOF_TOOL_SHAPE)
  const value = useMemo(() => ({ shape, setShape }), [shape])
  return <RoofToolShapeContext.Provider value={value}>{children}</RoofToolShapeContext.Provider>
}
