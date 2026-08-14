import { test } from '@playwright/test'

// ============================================================================
// SPIKE (throwaway harness, keep the resulting matrix): browser and platform
// chord deliverability audit.
//
// Phase 1, Spike 4 of docs/plans/2026-07-08-arris-migration.md (issue #498).
// docs/specs/2026-07-06-keyboard-and-command-model.md marks every
// Ctrl/Cmd+Shift+<key> default as provisional pending this audit (spec
// section 5) and lists a handful of non-Shift chords the model already
// assumes are browser-reserved (Cmd/Ctrl+N, +D, +P, +1..9) or aliased
// on purpose (Cmd/Ctrl+P as the print-based export fallback). This harness
// drives each locally installed Playwright browser engine at the real
// editor page, dispatches every candidate chord, and records whether a
// keydown for it reaches the page's own JavaScript (the only thing that
// matters for whether the app can bind and use it) or never arrives because
// the browser or OS claimed it first.
//
// Scope and a hard limitation: this machine is darwin (macOS), so the
// primary modifier under test is Meta (Cmd). Chromium's and Firefox's
// reserved-shortcut tables are platform-specific, not a symbol-for-symbol
// swap of Ctrl for Cmd, so pressing Control+<key> on this Mac does not
// stand in for what Windows or Linux Chrome/Firefox would do with the same
// chord; Windows and Linux are gaps this harness cannot close, and are
// reported as such. Playwright's "webkit" project is the WebKit engine, not
// Safari.app; it can tell us whether the engine's own default handling
// would swallow a keydown, but it does not run Safari's browser chrome or
// its macOS-level menu bindings (e.g. Cmd+, opening Safari's real
// Preferences window). Real Safari and Windows/Linux browsers need a human
// with those platforms to complete the audit; see spike-498-report.md.
//
// Run it:
//   pnpm build
//   pnpm exec playwright test --config=spikes/keyboard-chord-deliverability/playwright.config.ts
// ============================================================================

interface Chord {
  id: string
  description: string
  key: string
  shift: boolean
  source: string
}

// Every Ctrl/Cmd+Shift+<key> default the keyboard spec marks explicitly
// "(provisional)" in its section-4 binding tables.
const EXPLICIT_PROVISIONAL: Chord[] = [
  {
    id: 'focus-mode-toggle',
    description: 'Focus-mode toggle (hide chrome)',
    key: '.',
    shift: true,
    source: 'spec section 4, Shell/project/files',
  },
  {
    id: 'library-panel-toggle',
    description: 'Library panel toggle',
    key: 'l',
    shift: true,
    source: 'spec section 4, Shell/project/files',
  },
  {
    id: 'swap-previous-scope',
    description: 'Swap to previous scope',
    key: '\\',
    shift: true,
    source: 'spec section 4, Layers/scopes/floors',
  },
  {
    id: 'add-floor',
    description: 'Add floor',
    key: '=',
    shift: true,
    source: 'spec section 4, Layers/scopes/floors',
  },
  {
    id: 'duplicate-objects',
    description: 'Duplicate (objects)',
    key: 'd',
    shift: true,
    source: 'spec section 4, Selection/inspector/transforms',
  },
  {
    id: 'focus-finish-panel',
    description: 'Focus the finish panel from the canvas',
    key: 'f',
    shift: true,
    source: 'spec section 4, Paint and finish',
  },
  {
    id: 'jump-to-definition',
    description: "Jump to a term's definition",
    key: '/',
    shift: true,
    source: 'spec section 4, Underlay/help/era/site',
  },
]

// Reserved-anchor chords (spec section 3) that are still Ctrl/Cmd+Shift+<key>
// combinations. Section 5 states the provisional rule covers "every"
// Ctrl/Cmd+Shift default, not only the ones individually annotated, so these
// are in scope for the audit too.
const RESERVED_ANCHOR_SHIFT_CHORDS: Chord[] = [
  {
    id: 'recents',
    description: 'Recents (raised list)',
    key: 'o',
    shift: true,
    source: 'spec section 3, reserved anchors',
  },
  {
    id: 'export',
    description: 'Export',
    key: 'e',
    shift: true,
    source: 'spec section 3, reserved anchors',
  },
  {
    id: 'redo',
    description: 'Redo',
    key: 'z',
    shift: true,
    source: 'spec section 3, reserved anchors',
  },
  {
    id: 'select-similar-neighbor',
    description: 'Cmd/Ctrl+Shift+A, called out as already reserved (near-neighbor of select-all)',
    key: 'a',
    shift: true,
    source: 'spec section 4, Selection/inspector/transforms',
  },
  {
    id: 'incognito-neighbor',
    description: 'Cmd/Ctrl+Shift+N, called out as browser-reserved (avoided for Add Floor)',
    key: 'n',
    shift: true,
    source: 'spec section 4, Layers/scopes/floors',
  },
]

// Non-Shift chords the spec already assumes are intercepted or deliberately
// aliased onto a browser default; worth confirming empirically rather than
// taking on faith.
const ASSUMED_RESERVED_OR_ALIASED: Chord[] = [
  {
    id: 'create-project',
    description: 'Create project (assumed to open a browser window in a tab)',
    key: 'n',
    shift: false,
    source: 'spec section 5, item 1',
  },
  {
    id: 'duplicate-floor-neighbor',
    description: 'Cmd/Ctrl+D, called out as browser-reserved (bookmark)',
    key: 'd',
    shift: false,
    source: 'spec section 4, Layers/scopes/floors',
  },
  {
    id: 'export-print-alias',
    description: 'Cmd/Ctrl+P, the intercepted export alias (deliberate)',
    key: 'p',
    shift: false,
    source: 'spec section 3, reserved anchors',
  },
  {
    id: 'command-deck-alias',
    description: 'Mod+K, the command deck alias',
    key: 'k',
    shift: false,
    source: 'spec section 3, reserved anchors',
  },
  {
    id: 'tab-switch-neighbor',
    description: 'Cmd/Ctrl+1, representative of the reserved Cmd/Ctrl+1..9 tab-switch range',
    key: '1',
    shift: false,
    source: 'spec section 4, Shell/project/files',
  },
]

// Chords the spec assumes are NOT intercepted, included as a control group.
// Cmd/Ctrl+S in particular is worth confirming: it is a well-known
// browser-level "Save Page As" binding in some engines, and the spec states
// flatly that it "is never borrowed."
const ASSUMED_SAFE: Chord[] = [
  {
    id: 'undo',
    description: 'Undo',
    key: 'z',
    shift: false,
    source: 'spec section 3, reserved anchors',
  },
  {
    id: 'select-all',
    description: 'Select all',
    key: 'a',
    shift: false,
    source: 'spec section 3, reserved anchors',
  },
  {
    id: 'save-project',
    description: 'Save the project, stated "never borrowed"',
    key: 's',
    shift: false,
    source: 'spec section 3, reserved anchors',
  },
]

const ALL_CHORDS: Chord[] = [
  ...EXPLICIT_PROVISIONAL,
  ...RESERVED_ANCHOR_SHIFT_CHORDS,
  ...ASSUMED_RESERVED_OR_ALIASED,
  ...ASSUMED_SAFE,
]

test('audit chord deliverability on this platform', async ({ page, context, browserName }) => {
  // Close any real browser-chrome window a chord manages to spawn (e.g. a
  // "new window" default that survives even in headless mode) so it cannot
  // stall the run or leak between samples.
  context.on('page', (popup) => {
    if (popup !== page) {
      popup.close().catch(() => undefined)
    }
  })

  await page.goto('/')
  await page.waitForLoadState('domcontentloaded')

  const results: Array<{
    id: string
    description: string
    combo: string
    reached: boolean
    source: string
  }> = []

  for (const chord of ALL_CHORDS) {
    await page.evaluate(() => {
      const w = window as unknown as { spikeChordReceivedFlag?: boolean }
      w.spikeChordReceivedFlag = false
    })
    await page.evaluate(() => {
      const w = window as unknown as { spikeChordListenerRef?: (event: KeyboardEvent) => void }
      if (w.spikeChordListenerRef) {
        window.removeEventListener('keydown', w.spikeChordListenerRef, true)
      }
      w.spikeChordListenerRef = (event: KeyboardEvent) => {
        ;(window as unknown as { spikeChordReceivedFlag?: boolean }).spikeChordReceivedFlag = true
        event.preventDefault()
      }
      window.addEventListener('keydown', w.spikeChordListenerRef, true)
    })

    const modifiers = chord.shift ? 'Meta+Shift' : 'Meta'
    const combo = `${modifiers}+${chord.key}`
    try {
      await page.keyboard.press(combo, { timeout: 5000 })
    } catch {
      // A press that never resolves (rare, browser-chrome dialogs in headed
      // mode) is itself evidence the chord left the page; fall through and
      // record whatever the listener saw before the stall.
    }
    // Give a same-tick browser default (e.g. a synchronous dialog) a moment
    // to resolve before reading the flag back.
    await page.waitForTimeout(50)

    const reached = await page
      .evaluate(
        () =>
          (window as unknown as { spikeChordReceivedFlag?: boolean }).spikeChordReceivedFlag ??
          false,
      )
      .catch(() => false)

    results.push({
      id: chord.id,
      description: chord.description,
      combo,
      reached,
      source: chord.source,
    })
  }

  console.log(`SPIKE498_RESULTS_JSON_${browserName}=` + JSON.stringify(results))
})
