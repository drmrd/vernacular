import type { ToolEntry } from '../tools/tool-entry'

export function planCursor(entry: ToolEntry | undefined, panning: boolean): string {
  if (panning) {
    return 'grabbing'
  }
  return entry?.cursor ?? 'default'
}
