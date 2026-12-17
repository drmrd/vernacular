import type { ToolId } from './tool-types'

export type ToolSection = 'select' | 'draw' | 'period' | 'annotate'
export type ToolCursor = 'crosshair' | 'grab' | 'default'

export interface ToolChipPlacement {
  readonly section: ToolSection
  readonly order: number
}

export interface ToolEntry {
  readonly id: ToolId
  readonly label: string
  readonly cursor: ToolCursor
  /** Absent: the tool has no chip in the tools panel. */
  readonly chip?: ToolChipPlacement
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
