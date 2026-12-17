import { useActiveTool } from './active-tool-context'
import { Chip, ToolChip } from './tool-chip'
import type { ToolEntry, ToolRegistry, ToolSection } from './tool-entry'
import { TOOL_PLACEHOLDERS, TOOL_SECTIONS, type ToolPlaceholder } from './tool-sections'
import { useToolRegistry } from './tool-registry-context'
import { SectionLabel } from '../design-system'
import { useRovingRadioGroup } from './roving-radio-group'
import '../design-system/segmented.css'
import './tools-panel.css'

type SectionItem =
  | { order: number; entry: ToolEntry; placeholder?: undefined }
  | { order: number; entry?: undefined; placeholder: ToolPlaceholder }

// The chips of one section: the registered tools placed there and the placeholders
// for planned tools, by order. The sort is stable, so equal orders keep registry order.
function sectionItems(registry: ToolRegistry, section: ToolSection): SectionItem[] {
  const entries: SectionItem[] = registry.tools
    .filter((entry) => entry.chip?.section === section)
    .map((entry) => ({ order: entry.chip?.order ?? 0, entry }))
  const placeholders: SectionItem[] = TOOL_PLACEHOLDERS.filter(
    (placeholder) => placeholder.section === section,
  ).map((placeholder) => ({ order: placeholder.order, placeholder }))
  return [...entries, ...placeholders].sort((a, b) => a.order - b.order)
}

function RegisteredChip({
  entry,
  fallbackTabStop,
}: {
  entry: ToolEntry
  fallbackTabStop: boolean
}) {
  const { tool, setTool } = useActiveTool()
  const ChipComponent = entry.chip?.Chip ?? ToolChip
  return (
    <ChipComponent
      entry={entry}
      active={tool === entry.id}
      select={() => setTool(entry.id)}
      fallbackTabStop={fallbackTabStop}
    />
  )
}

function ToolRailSections() {
  const { tool } = useActiveTool()
  const registry = useToolRegistry()
  // A radiogroup with no checked option would leave every chip at tabindex -1 and
  // drop the whole rack out of the tab order, so the first chip holds the tab stop
  // until a chip is checked again. Some tools are armed from elsewhere in the editor
  // (the library panel arms place-furniture, the underlay panel arms calibrate), and
  // while one of those runs no chip is checked.
  const orphanTool = registry.tool(tool)?.chip === undefined
  const sections = TOOL_SECTIONS.map((layout) => ({
    layout,
    items: sectionItems(registry, layout.section),
  })).filter(({ items }) => items.length > 0)
  return (
    <>
      {sections.map(({ layout, items }, sectionIndex) => {
        const chips = items.map((item, itemIndex) =>
          item.entry ? (
            <RegisteredChip
              key={item.entry.id}
              entry={item.entry}
              fallbackTabStop={orphanTool && sectionIndex === 0 && itemIndex === 0}
            />
          ) : (
            <Chip
              key={item.placeholder.label}
              label={item.placeholder.label}
              icon={item.placeholder.icon}
              unavailable
            />
          ),
        )
        return (
          <section key={layout.section} className="tools-panel__section">
            <SectionLabel className="tools-panel__section-heading">{layout.heading}</SectionLabel>
            {layout.grid ? <div className="tools-panel__grid">{chips}</div> : chips}
          </section>
        )
      })}
    </>
  )
}

export function ToolsPanel() {
  const { containerRef, onKeyDown } = useRovingRadioGroup<HTMLDivElement>()
  return (
    <div
      ref={containerRef}
      className="tools-panel"
      role="radiogroup"
      aria-label="Tools"
      onKeyDown={onKeyDown}
    >
      <ToolRailSections />
    </div>
  )
}
