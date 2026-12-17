import type { ToolRegistry } from './tool-entry'

/** A short human-readable label for a tool, shown in the status bar. An unregistered id is its own label. */
export function toolLabel(registry: ToolRegistry, id: string): string {
  return registry.tool(id)?.label ?? id
}
