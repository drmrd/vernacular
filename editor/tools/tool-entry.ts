export type ToolCursor = 'crosshair' | 'grab' | 'default'

export interface ToolEntry {
  id: string
  label: string
  cursor: ToolCursor
}

export interface ToolRegistry {
  readonly tools: readonly ToolEntry[]
  tool(id: string): ToolEntry | undefined
}

export function createToolRegistry(tools: readonly ToolEntry[]): ToolRegistry {
  const toolsById = new Map<string, ToolEntry>()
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
