import { SNAP_KIND_LABELS } from '../commands/snap-commands'
import { answerEntryKey } from '../design-system'
import { useFollowingText } from '../elements/use-following-text'
import { TOGGLABLE_SNAP_KINDS, type TogglableSnapKind } from './snap-preferences'
import { useSnapPreferences, useSnapPreferencesStore } from './snap-preferences-context'
import './snap-panel.css'

const MIN_RADIUS = 1

/** Per-kind tooltips that explain what a snap source does; absent kinds show no tooltip. */
const SNAP_KIND_TOOLTIPS: Partial<Record<TogglableSnapKind, string>> = {
  trace: "Snap the wall tool to the four corners of a visible underlay's footprint",
}

function titleCase(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

interface SnapKindToggleProps {
  kind: TogglableSnapKind
  checked: boolean
  onToggle: () => void
}

function SnapKindToggle({ kind, checked, onToggle }: SnapKindToggleProps) {
  return (
    <label className="snap-panel__kind" title={SNAP_KIND_TOOLTIPS[kind]}>
      <input type="checkbox" checked={checked} onChange={onToggle} />
      {titleCase(SNAP_KIND_LABELS[kind])}
    </label>
  )
}

/**
 * The catch radius, stored on Enter and on blur. An emptied field, or Escape, goes back to the last
 * radius. The field then shows the radius that is stored, which can be larger than the typed one.
 */
function CatchRadiusField() {
  const { pixelRadius } = useSnapPreferences()
  const store = useSnapPreferencesStore()
  const { text, edited, typeText, settleOn } = useFollowingText(String(pixelRadius))

  function commit(): void {
    if (!edited) return
    if (text !== '') store.setPixelRadius(Number(text))
    settleOn(String(store.getPreferences().pixelRadius))
  }

  return (
    <label className="snap-panel__radius">
      Catch radius
      <input
        type="number"
        min={MIN_RADIUS}
        value={text}
        onChange={(event) => typeText(event.target.value)}
        onKeyDown={(event) =>
          answerEntryKey(event, { enter: commit, escape: () => settleOn(String(pixelRadius)) })
        }
        onBlur={commit}
      />
    </label>
  )
}

/** The precision snapping panel: a master toggle, a per-kind toggle, and the catch radius. */
export function SnapPanel() {
  const preferences = useSnapPreferences()
  const store = useSnapPreferencesStore()
  return (
    <section className="snap-panel" aria-label="Snapping preferences">
      <label className="snap-panel__master">
        <input
          type="checkbox"
          checked={preferences.enabled}
          onChange={() => store.setEnabled(!preferences.enabled)}
        />
        Snapping
      </label>
      <fieldset className="snap-panel__kinds" disabled={!preferences.enabled}>
        <legend>Snap to</legend>
        {TOGGLABLE_SNAP_KINDS.map((kind) => (
          <SnapKindToggle
            key={kind}
            kind={kind}
            checked={preferences.kinds[kind]}
            onToggle={() => store.toggleKind(kind)}
          />
        ))}
      </fieldset>
      <CatchRadiusField />
    </section>
  )
}
