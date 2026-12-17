import type { ToolId } from './tool-types'

export type ToolSection = 'select' | 'draw' | 'period' | 'annotate'
export type ToolCursor = 'crosshair' | 'grab' | 'default'

export interface ToolChipPlacement {
  section: ToolSection
  order: number
}

export interface ToolEntry {
  id: ToolId
  label: string
  cursor: ToolCursor
  /** Absent: the tool has no chip in the tools panel. */
  chip?: ToolChipPlacement
}

export interface ToolRegistry {
  readonly tools: readonly ToolEntry[]
  tool(id: ToolId): ToolEntry | undefined
}

export function createToolRegistry(tools: readonly ToolEntry[]): ToolRegistry {
  const toolsById = new Map<ToolId, ToolEntry>()
  for (const entry of tools) {
    if (toolsById.has(entry.id)) {
      throw new Error(`Tool "${entry.id}" is registered twice`)
    }
    toolsById.set(entry.id, entry)
  }
  return {
    tools: [...tools],
    tool: (id) => toolsById.get(id),
  }
}
