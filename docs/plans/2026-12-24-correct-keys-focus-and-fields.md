# Correct Keys, Focus, and Fields Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs `green:proof`.

**Goal:** One key press does one thing, the focus never falls to the page when a menu, a form, or an element goes away, and a field shows the value that is in use.

**Architecture:** Fourteen reports (twelve from the defect search, one about the undo keys, and issue #1696), ten cycles. The menus share `useMenuButton`, and the rename forms share two small hooks in `editor/design-system`. The two entity lists get one roving focus hook in `bridge/react` that works on ids. The keyboard guard reads the modifiers of a press. In `core/`, the timezone gets one reader and one rule, and the wall thickness command gets one more rule. No new command and no schema step.

**Tech Stack:** TypeScript, React, Vitest with Testing Library and user-event, Playwright and Storybook (after the cycles).

**Design:** `docs/knowledge/decisions/ADR-0328-a-key-does-one-thing-the-focus-has-a-place-to-go-and-a-field-says-what-is-in-use.md`. Read it first; "decision N" below is one of its numbered decisions.

## Global Constraints

- `core/` imports no React and no Three.js; `bridge/` cannot import `editor/`. All changes of the project go through `dispatch(command)`.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers, no nested ternary, complexity 10. Already over 300 lines: `editor/plan/plan-overlay.tsx` (345), `editor/plan/opening-inspector.tsx` (354), `editor/plan/plan-view.tsx`, `editor/environment/environment-panel.tsx` (322). They only get an import and a call or two; new parts go into new files.
- A test uses the steps of a user (click, Tab, type, press a key) or sends a command. It does not call a hook's internals or read a ref.
- A test of a focus change checks `document.activeElement` (`toHaveFocus`), and a test of a key that must do one thing also checks what must not have happened (the selection, the wall run, the tool, the project).
- `Current` lists existing tests that must stay green with the same expectations. Only the tests under "Sweeps and fixtures" change.
- `green:proof` counts only the test files that the RED commits of a cycle change (ADR-0225). Each line that GREEN adds or rewrites must be run by a test in one of those files.
- A new component module needs a story in the same commit (`scripts/story-coverage/story-coverage.test.ts`). A module of hooks or functions needs none.
- Existing controls, wording, and layout only. No new control.
- US spelling, no em-dashes, no names of other products, invented buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Commit with `git commit --no-verify` after eslint, prettier, typecheck, and commitlint by hand; never `git stash`. Node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`). Heavy commands go through `heavy.sh` with the sandbox off. No `rm` in any form.
- `refactor:` commits do not edit test bodies. A test that comes out of a review goes before the `fix:` commit of its cycle.
- Record number: only ADR-0328.

## Facts found in the code and in three browsers (2026-12-26)

1. All fourteen reports are right about the code. Only the report on the undo keys is too narrow: a list, a checkbox, a radio button, and a slider hold back every chord, so cycle 8 covers all of them.
2. A small page was run in Chromium, Firefox, and WebKit. An Enter whose `keydown` moves the focus to a button presses that button in all three. A press on a canvas keeps the text marked on the page. A chord pressed on a `select` reaches the window.
3. Removing the focused element puts the focus on `body` in all three. Only Chromium sends a native `blur` for it, and React sends no `onBlur` for a removal during a commit. A hook that keeps the focus therefore cannot wait for a blur.
4. `ShellProviders` mounts `ToolFeedbackProvider` above `KeybindingLayer`, so a command can speak through `useToolFeedback().show`. `useEndOfToolSentence` ends a sentence at the next change of the project or the selection, so `show` comes after both.
5. `dispatcher.undo()` commits an open transaction first, and `canUndo()` counts one that is open. An undo in the middle of a slider drag takes back the whole drag. An arrow press on a slider is no drag: Chromium, Firefox, and WebKit fire `input` and then `change` for each press, and `OpacitySlider` commits on the native `change`.
6. No wall profile has a display name in the registry, and no control sets a profile (issue #1413).
7. Node 22 knows `America/New_York`, `america/new_york`, `EST`, `+05:00`, `Etc/GMT+5`. It does not know `America/New_York ` with a space, the empty text, `Eastern`, `New York`, `GMT+5`. For dates before standard time it gives offsets with seconds, such as `GMT-04:56:02`.
8. React `stopPropagation` keeps a key from the bubble listeners on the window: the keybindings, the return to Select, the wall run, the measurement, and the calibration. The capture listener of `useKeybindings` runs earlier and only prevents a browser default.

## Work in other lanes

- #1521 moves the window listeners to a keyboard router. Do not start it here; keep the listeners where they are.
- #1413 adds the control for the construction profile. It builds on cycle 9.
- The finish and porch lanes edit `opening-inspector.tsx`, `wall-inspector.tsx`, and the bay inspector. Keep the edits there to the lines named below.

## Review Focus

1. Cycles 1, 3, and 6: the focus is never taken from a place that the user chose. Each move happens only after a key or press inside the form or menu, or when the focus is on `body` because the focused element was removed.
2. Cycle 3: a choice that opens a dialog. The dialog has to give the focus back to the button of the menu.
3. Cycle 3: an armed calibration keeps the Underlay flyout open during its two clicks on the plan, and Escape on the plan still cancels the first click.
4. Cycle 4: a site object is not created by clearing a timezone that is not there, and clearing twice gives one undo step.
5. Cycle 5 and 6: an element that is deleted together with its neighbors. The successor is the first survivor after it in the old order, not the entry at the old index.
6. Cycle 8: AltGr on Windows arrives as Ctrl and Alt. It types characters and is no chord.
7. Cycle 8: a slider that is being dragged with the pointer has an open transaction. An arrow press on it is a step of its own.
8. Cycle 8: Backspace, Delete, and Escape are no chords. The wall run and the return to Select read `event.key` and no modifier, so a list that gave up Ctrl+Backspace would lose a wall segment.

---

## The cycles

### Cycle 1: A rename form takes the focus and gives it back

- **Behavior:** decision 1. Typing right after "Rename ..." goes into the name, and after Save, Enter, or Escape the focus is on the button that opened the form.
- **Kind:** red-green-blue.
- **Test files:** `editor/shell/rename-focus.test.tsx` (new, the whole shell), `editor/environment/environment-scenes-focus.test.tsx` (new), `editor/shell/floor-switcher-focus.test.tsx` (new), `editor/shell/project-menu-focus.test.tsx` (new).
- **Public signatures:**

  ```ts
  // exist
  renderEditorShell({ props?, settingsService? }): { session, selection, activeFloor, container }
  addGroundWall(session): string            // the key of the new wall
  EnvironmentScenes({ scenes, environment, onEnvironmentChange, dispatch })
  FloorSwitcher({ floors, activeFloorId, onSelectFloor, onAddFloor, onRenameFloor? })
  ProjectMenu({ projectName?, onRename?, onSave?, ... })
  // editor/design-system/rename-focus.ts (new, exported from the index of the design system)
  /** The ref of a text field that takes the focus, with its text selected, when it mounts. */
  export function useFocusOnOpen(): RefObject<HTMLInputElement | null>
  /** `ref` goes on the button that opens a form. After `giveBack()` the button takes the focus, in the commit that shows it. */
  export function useOpenerFocus<E extends HTMLElement>(): { ref: RefObject<E | null>; giveBack: () => void }
  ```

  Labels: scene row buttons `Rename <scene>`, its field `Rename <scene>`; "Rename floor" and "Floor name"; the menu button "Project", its item "Rename", and "Project name"; the submit button "Save name" in all three.

- **RED cases:**
  1. In the shell, with a ground wall selected and one saved scene: press "Rename <scene>", then Backspace. The wall is still in the project, the field has the focus and is empty.
  2. `EnvironmentScenes`: after "Rename <scene>" the field has the focus and its whole text is selected, so typing `Winter noon{Enter}` sends one rename to "Winter noon".
  3. After that Enter, after a click on "Save name", and after Escape, the "Rename ..." button of the same scene has the focus (with two scenes in the list, for the second one).
  4. The scene is renamed and its button has a new label: the button "Rename Winter noon" has the focus.
  5. `FloorSwitcher`: "Rename floor" puts the focus in "Floor name" with the text selected. Enter, "Save name", and Escape put it on "Rename floor".
  6. `FloorSwitcher`: during a rename the user clicks another floor. The rename ends as today and the clicked floor button keeps the focus.
  7. `ProjectMenu`: the item "Rename" puts the focus in "Project name" with the text selected. Enter, "Save name", and Escape put it on the "Project" button.
  8. An Escape that is part of a text composition keeps the form and the focus (one case, in the scene form).

- **Sweeps and fixtures in the same step:** none. `Current`: `environment-scenes*.test.tsx`, `floor-switcher*.test.tsx`, `project-menu*.test.tsx`, `blank-names-from-the-editor.test.tsx`.
- **Implementer may touch:** new `editor/design-system/rename-focus.ts` and the design-system index; `editor/environment/environment-scenes.tsx`, `editor/shell/floor-switcher.tsx`, `editor/shell/project-menu.tsx`, `editor/projects/card-rename-form.tsx`.
- **GREEN approach:** `useFocusOnOpen` is the effect of `card-rename-form.tsx`, moved; the four forms use it in place of `autoFocus`. `useOpenerFocus` sets a flag in `giveBack` and focuses `ref.current` in a layout effect while the flag is set. Call `giveBack` from commit and cancel only, not from the effect that ends a floor rename when the active floor changes. `Button` and `IconButton` take a `ref`.
- **Commits:** `test: keep the focus in a rename form and give it back to its button`, `fix: put the focus in a rename form and back on its button`.
- [ ] RED, GREEN, BLUE

### Cycle 2: One Enter does one thing in the palette and the library

- **Behavior:** decisions 2 and 3.
- **Kind:** red-green-blue.
- **Test files:** `editor/commands/command-palette-enter-once.test.tsx` (new), `editor/library/library-enter-places.test.tsx` (new, the whole shell), `editor/plan/furniture-placement-context.test.tsx`.
- **Public signatures:**

  ```ts
  // exist
  CommandPaletteDialog({ commands, context, onClose })
  useFurniturePlacement(): { armed, rotation, armItem(item), disarm(), rotateArmed() }
  libraryItem(...), stockedRegistry(...)    // editor/library/library-test-support.ts
  AssetRegistryProvider({ registry, children })
  ```

- **RED cases:**
  1. A page with a button that counts its clicks and opens the palette, as the shell does. Focus the button, open the palette, type `undo`, press Enter with `userEvent.keyboard`. The command ran once, the count is as before the Enter, the button has the focus.
  2. The same with no text typed, so that the first row runs.
  3. The `keydown` of that Enter has its default prevented. An Enter with no matching command keeps the palette open and runs nothing.
  4. Shell with a library that lists one chair: tab to the chair in the open Library, Enter. The button is pressed. Arrow keys, `r`, Enter: the project holds one chair at the marker, turned by one step, and the chair button still has the focus.
  5. Enter once more places a second chair.
  6. Space on the pressed chair button places nothing and keeps the turn. So does a mouse click on it.
  7. Choosing another item sets the turn to 0. Arming the same item after `disarm()` does too.
  8. Enter on the chair button while another tool is active arms the chair and places nothing.
- **Sweeps and fixtures in the same step:** `furniture-placement-context.test.tsx`: if a test arms the same item twice and expects 0, give it a second item. A swatch of the Textures shelf stays an ordinary button. `Current`: `command-palette*.test.tsx`, `library-panel*.test.tsx`, `library-launcher*.test.tsx`, `keyboard-guard-armed-control.test.ts`, `porch-steps` tests that use `pressedArmedToolControl`.
- **Implementer may touch:** `editor/commands/command-palette.tsx`, `editor/library/library-panel.tsx`, `editor/plan/furniture-placement-context.ts`.
- **GREEN approach:** `event.preventDefault()` before `run(first)` in the branch of the search field. Spread `ARMED_TOOL_CONTROL_ATTRIBUTE` on the furniture grid button, as `add-porch-part-button.tsx` does. `armItem` resets the rotation only when `formatAssetReference(item.reference)` differs from that of the armed item.
- **Commits:** `test: run a palette command and place a library item with one Enter each`, `fix: stop Enter from pressing a second button and place the chosen library item`.
- [ ] RED, GREEN, BLUE

### Cycle 3: Escape only closes a menu, and a choice returns the focus

- **Behavior:** decision 4, for the Project, Export, card, and Underlay menus.
- **Kind:** red-green-blue. Hard: four menus, and dialogs and forms that open from them.
- **Test files:** `editor/shell/menu-escape-keeps-the-work.test.tsx` (new, the whole shell), `editor/design-system/use-menu-button.test.tsx`, `editor/plan/underlay-menu-focus.test.tsx` (new), `editor/projects/project-card-menu.test.tsx`, `bridge/react/use-kept-focus.test.tsx` (new).
- **Public signatures:**

  ```ts
  // editor/design-system/use-menu-button.ts
  export interface MenuButton<C extends HTMLElement> {
    open: boolean; toggle(): void; close(): void; containerRef; triggerProps; menuProps   // exist
    /** Runs the action of an entry: the focus goes to the button and the menu closes first. */
    choose(action: () => void): void
  }
  // bridge/react/use-kept-focus.ts (new, exported from bridge)
  /**
   * Spread the handlers on a container. When a commit removes the focused element inside it and the
   * focus is on the page body, `place` is called in that commit with the removed element.
   */
  export function useKeptFocus<E extends HTMLElement>(place: (lost: HTMLElement) => void): {
    readonly onFocus: (event: FocusEvent<E>) => void
    readonly onBlur: (event: FocusEvent<E>) => void
  }
  // exists
  UnderlayMenu(props: UnderlayPanelProps)   // button "Underlay", item "Load image", rows "Underlay 1" with "Remove"
  ```

- **RED cases:**
  1. Shell, two walls selected, Export menu open: Escape closes it, both walls are still selected, "Export" has the focus.
  2. Shell, Wall tool with one point down (`wall-drawing-test-support.ts` or the keyboard: Enter for the first point), Project menu open: Escape closes it and the run goes on, so that the next point adds a wall. The Wall tool is still on.
  3. Shell, Door tool on, Project menu open: Escape leaves the Door tool on.
  4. Cases 1 and 3 for the Underlay menu, with the focus on "Load image". Case 1 again with the focus on the opacity slider and on the "Underlay" button.
  5. A second Escape after case 1 clears the selection as before.
  6. `useMenuButton`: Escape on the button while the menu is open closes it and does not reach the window; with a closed menu it does reach the window.
  7. A composing Escape in "Known distance" keeps the flyout open and does not reach the window as a cancel (the flyout state is enough).
  8. Opening the Underlay menu puts the focus on "Load image".
  9. "Load image", each Export entry, "Save" in the Project menu, and "Export" on a project card: the action runs once, the menu closes, the button of the menu has the focus. A click with the mouse does the same.
  10. An entry that opens a dialog with `useFocusTrap`: when the dialog closes, the button of the menu has the focus. An entry that opens a rename form leaves the focus in the form.
  11. "Remove" of an underlay row puts the focus on "Load image", and the flyout stays open.
  12. Calibration armed: a press on the plan keeps the flyout open. Escape with the focus on the page body after the first click cancels that click and keeps the flyout.
  13. `useKeptFocus`: `place` is called when the focused child is removed; not when the focus had moved to another element first, not when it had been blurred to the body, and not when another child is removed.
- **Sweeps and fixtures in the same step:** `underlay-menu.test.tsx`: a test that presses Escape with the focus on the page moves it into the menu first. `use-menu-button.test.tsx`: test components that build a `MenuButton` by hand get `choose`. `Current`: `underlay-menu-composing.test.tsx`, `underlay-menu-panel.test.tsx`, `export-menu.test.tsx`, `project-menu*.test.tsx`, `card-list*.test.tsx`, `e2e/tests/menu-keyboard.spec.ts`.
- **Implementer may touch:** `editor/design-system/use-menu-button.ts`; `editor/shell/project-menu.tsx`, `editor/shell/export-menu.tsx`, `editor/projects/project-card-menu.tsx`; `editor/plan/underlay-menu.tsx`; new `bridge/react/use-kept-focus.ts`, `bridge/index.ts`.
- **GREEN approach:** in `handleMenuKeyDown` stop the propagation of the React event and share the handler with the button while the menu is open. `choose` focuses the button, closes, then runs the action. Replace the document listener of the Underlay flyout by an `onKeyDown` on its root that skips composing keys. Keep the outside pointer rule of the flyout with its calibration exception. Give the flyout list `tabIndex={-1}`, so that a press on its padding leaves the focus inside. `useKeptFocus` keeps the last focused element in a ref, and a layout effect without a dependency list checks `!lost.isConnected && document.activeElement === document.body`.
- **Commits:** `test: close a menu with Escape and nothing else, and give the focus back`, `fix: let Escape only close an open menu and return the focus to its button`.
- [ ] RED, GREEN, BLUE

### Cycle 4: A timezone is known, or it is said that it is not

- **Behavior:** decisions 5 and 6.
- **Kind:** red-green-blue. Hard: stored data.
- **Test files:** `core/model/site-timezone.test.ts` (new), `core/environment/timezone-offset.test.ts`, `core/commands/handlers/site-commands.test.ts`, `editor/metadata/site-editor-timezone.test.tsx` (new, over a live session), `editor/environment/environment-panel-timezone.test.tsx` (new).
- **Public signatures:**

  ```ts
  // core/model/site-timezone.ts (new, exported from core)
  export type SiteTimezone =
    | { readonly status: 'none' }
    | { readonly status: 'known'; readonly name: string }     // without spaces around it
    | { readonly status: 'unknown'; readonly name: string }
  export function timezoneOf(site: Site | undefined): SiteTimezone
  // core/model/site-rules.ts
  /** Shown in the field and by a refused command. */
  export const SITE_TIMEZONE_MESSAGE =
    'The timezone must be a name such as America/New_York or Europe/London'
  export function requireSiteTimezone(timezone: string): void    // rule 'site/timezone'; blank passes
  // exist
  setSiteTimezone(timezone: string)
  utcOffsetMinutesFor(timezone: string | undefined, date: string, fallbackLongitude?: number): number
  SiteEditor({ site, units, dispatch }), EnvironmentPanel({ site, environment, onEnvironmentChange })
  ```

  Notices of the Environment panel: with no timezone the present sentence; with an unknown one `The timezone "<name>" is not known, so solar time is estimated from the longitude of the site. Set the timezone in the Site panel for exact sun angles.`

- **RED cases:**
  1. `timezoneOf`: no site, no key, `''`, and `'  '` are none; `'America/New_York '` is known as `America/New_York`; `'america/new_york'` is known and keeps its case; `'Eastern'`, `'New York'`, `'GMT+5'` are unknown.
  2. `setSiteTimezone('America/New_York ')` stores `America/New_York`.
  3. `setSiteTimezone('')` and `('  ')` remove the key from the site and keep its other keys; undo brings the name back. On a site with no timezone, and on a project with no site, they change nothing: no undo step, and `project.site` is as it was.
  4. `setSiteTimezone('Eastern')` is refused with `site/timezone` and the message, and changes nothing.
  5. `utcOffsetMinutesFor('America/New_York ', '2026-06-21', -74)` is -240. `('America/New_York', '1880-06-21', 0)` is -296. An unknown name with longitude -74 is still -300.
  6. Field: type `Eastern{Enter}`. The text stays, the field is invalid with the message, the project keeps the old name. Type a known name and Enter: stored, no message.
  7. Field: Tab away from `Eastern`: the same as Enter. Escape gives back the stored name and drops the message.
  8. Field: clear it and press Enter. The key is gone from the project, the field is empty. An unedited unknown stored name stays with no message at blur. With `America/New_York` stored, a space typed after it and Enter: the field shows the name without the space, and there is no undo step. Spaces typed on a site with no timezone: the field is empty after Enter.
  9. Panel in daylight with a location: `''` and `'  '` show the notice about no timezone; `'Eastern'` shows the one that names it. Neither shows a "timezone" part in the location line. With `Europe/Paris` and `Europe/Paris ` there is no notice, and the line ends with "timezone Europe/Paris".
  10. No timezone notice in drafting, and none beside the sample daylight notice.
- **Sweeps and fixtures in the same step:** `core/commands/testing/other-rule-samples.ts`: a sample for `site/timezone`. `core/model/stored-other-breaks-test-support.ts`: a stored `Eastern` is one break with no elements. `site-editor-typed-degrees.test.tsx`: its emptied field case still sends `setSiteTimezone('')`. Grep `timezone:` in `core/`, `editor/`, `bridge/`, `app/`, and `e2e/` for made-up names; the ones found so far are all known. `Current`: `environment-panel.test.tsx`, `daylight-site` tests, `editor-session.test.ts`.
- **Implementer may touch:** new `core/model/site-timezone.ts`; `core/model/site-rules.ts`, `core/model/rejection.ts`, `core/model/rule-breaks-of.ts`, `core/environment/timezone-offset.ts`, `core/environment/daylight-site.ts`, `core/commands/handlers/site-commands.ts`, `core/index.ts`; `editor/metadata/site-editor.tsx`; `editor/environment/environment-panel.tsx` and a new module beside it for the notice.
- **GREEN approach:** a name is known when `new Intl.DateTimeFormat('en-US', { timeZone })` does not throw. Trim in `timezoneOf` and in the handler. Add optional seconds to `GMT_OFFSET_PATTERN` and round to the nearest minute. In the field show the refusal of the dispatch through `commitRefusal` and the `error` of `SiteTextField`; keep the text edited after a refusal. After an accepted entry call `settleOn` with the value that is now stored (the name without the spaces, or an empty text), not `settle`: `useFollowingText` replaces the text only when the shown value changes. If the notice becomes a component file, it gets a story; a function in a `.ts` module that returns the sentence needs none and is preferred.
- **Commits:** `test: refuse an unknown timezone and say when solar time is estimated`, `fix: store only a known timezone and say when solar time is estimated`.
- [ ] RED, GREEN, BLUE

### Cycle 5: The entity lists follow the focused element

- **Behavior:** decision 7, in the plan and in the 3D view.
- **Kind:** red-green-blue. Hard.
- **Test files:** `bridge/react/use-roving-entries.test.tsx` (new), `editor/plan/plan-overlay-focus-follows.test.tsx` (new), `bridge/react/scene-proxy-overlay.test.tsx`, `bridge/react/use-proxy-roving-focus.test.tsx`, `editor/plan/use-plan-authoring-handled-keys.test.tsx`.
- **Public signatures:**

  ```ts
  // bridge/react/use-roving-entries.ts (new, exported from bridge)
  export interface RovingEntries {
    /** The place of the entry with the tab stop; 0 for an empty list. */
    focusIndex: number
    /** Goes on the element around the entries, which have role="option". */
    containerRef: RefObject<HTMLDivElement | null>
    onFocus: (event: FocusEvent<HTMLElement>) => void
    /** An arrow, Home, or End moves the focus. False when the key moves nothing. */
    moveFocus: (key: string) => boolean
    focusEntry: (index: number) => void
  }
  export function useRovingEntries(ids: readonly string[], ends: 'stop' | 'wrap'): RovingEntries
  /** The entry that takes over from a lost one: the first survivor after it in the old list, else the last one before it. */
  export function successorOf(lost: string, before: readonly string[], after: readonly string[]): string | undefined
  // changed: the ids in place of the count
  useOverlayKeyboard(ids: readonly string[], selection: SelectionStore): OverlayKeyboard
  useProxyRovingFocus(ids: readonly string[]): ProxyRovingFocus      // also gets onFocus
  ```

- **RED cases** (plan list with four walls unless named; the focus is on the third):
  1. The first wall goes: the focus is still on the same element, it has the only tab stop, and the focus label names it. ArrowRight goes to the last wall, ArrowLeft to the one before.
  2. The wall comes back (undo): the same three checks.
  3. A wall is added in front (redo): the same.
  4. The third entry is not focused but has the tab stop, and it goes: the tab stop is on the next one; when it was the last, on the one before. When entries 3 and 4 go together it is on entry 2.
  5. The order of the list changes: the tab stop stays with its element.
  6. The plan list stops at both ends, and the 3D list wraps, as today. Home and End work in both.
  7. The 3D list: cases 1 to 4, and an entry that was focused with a click or by `focus()` becomes the tab stop, so that the next arrow starts there.
  8. `successorOf`: first, middle, last, several neighbors, an empty `after`, and an `after` that holds none of the old ids, which gives undefined.
  9. The whole list is replaced by other entries: the tab stop is on the first entry.
- **Sweeps and fixtures in the same step:** `use-proxy-roving-focus.test.tsx` and `use-plan-authoring-handled-keys.test.tsx` pass ids. Remove `editor/plan/overlay-keyboard.test.ts` with `git rm`. Its cases (one step, the stop at both ends, Home, End, another key, an empty list) go into `bridge/react/use-roving-entries.test.tsx`. `Current`: `plan-overlay*.test.tsx`, `scene-proxy-overlay.test.tsx`, `live-scene-view-props.test.tsx`, `use-plan-authoring-handled-keys.test.tsx`.
- **Implementer may touch:** new `bridge/react/use-roving-entries.ts`; `bridge/react/use-proxy-roving-focus.ts`, `bridge/react/scene-proxy-overlay.tsx`, `bridge/index.ts`; `editor/plan/use-overlay-keyboard.ts`, `editor/plan/plan-overlay.tsx`; remove `editor/plan/overlay-keyboard.ts` with `git rm`; its rule moves into `bridge/react/use-roving-entries.ts`.
- **GREEN approach:** hold the id of the tab stop and the ids of the last render. When the id is gone, take `successorOf`, or the first entry when that gives undefined; derive the index in render, so that no frame shows the wrong entry. Both present hooks become thin callers.
- **Commits:** `test: keep the entity lists on the focused element after another one goes`, `fix: follow the focused element and not its place in the entity lists`.
- [ ] RED, GREEN, BLUE

### Cycle 6: The focus stays on the plan when the focused element goes

- **Behavior:** decisions 8 and 9; issue #1696.
- **Kind:** red-green-blue. Hard.
- **Test files:** `editor/shell/focus-after-delete.test.tsx` (new, the whole shell), `editor/plan/plan-overlay-lost-focus.test.tsx` (new), `bridge/react/scene-proxy-overlay-lost-focus.test.tsx` (new), `editor/commands/delete-selection-command.test.ts`.
- **Public signatures:**

  ```ts
  // editor/commands/command.ts
  export interface CommandContext {
    // ... as today, and:
    /** Speaks which elements were deleted. Called after the delete, with labels read before it. */
    announceDeleted?: (elements: readonly ElementRef[]) => void
  }
  // editor/commands/deleted-sentence.ts (new)
  /** "Deleted Wall 1", or "Deleted 3 elements". An element with no label makes it "Deleted 1 element". */
  export function deletedSentence(
    elements: readonly ElementRef[],
    labels: ReadonlyMap<string, string>,
  ): string
  // exist: useKeptFocus (cycle 3), successorOf and useRovingEntries (cycle 5)
  // role="group" named "Plan elements" is on the overlay of the plan, and takes the focus of an empty plan.
  // The overlay of the 3D view is role="group" named "3D elements".
  ```

- **RED cases** (shell with three walls drawn through the session):
  1. Focus the entry of the first wall, Enter, Delete. The wall is gone, the entry of the second wall has the focus and is not selected, and the live region of the plan says "Deleted Wall 1". The same with Backspace.
  2. The last wall: the focus goes to the one before. The only wall: the focus is on "Plan elements". When no entry of the old list is left and the list holds other elements, the focus is on "Plan elements" and the tab stop is on the first entry. An undo that removes the active floor does this, because the plan then shows another floor.
  3. Mod+Z after case 1: the wall is back, and the focus is where it was. The same after the case with one wall.
  4. Two walls selected, the focus on one of them, Delete: "Deleted 2 elements", the focus on the third.
  5. The focus on a selected wall with an opening. Delete removes both. The focus is on a surviving entry.
  6. A porch is selected and the focus is on one of its handle buttons. Delete: the focus is on the neighbor of the porch in the list. A handle that goes while the porch stays (an undo that takes an edge back): the focus is on the entry of the porch.
  7. A piece is placed and its entry is focused. Undo removes it: the focus is on a neighbor, not on the body.
  8. "Delete selection" from the palette, opened with the focus on the entry: the same end as case 1.
  9. Cut (Mod+X) of a focused wall: the focus is on a neighbor.
  10. The focus is in an inspector field or on a toolbar button while a wall goes through the session: the focus does not move.
  11. The 3D list: an entry that has the focus goes; the focus is on the neighbor, or on "3D elements" when the list is empty or holds none of the old entries.
  12. The sentence ends at the next selection or change of the project.
  13. A piece is placed, Undo removes it, then Delete: nothing is said to be deleted. With the undone piece and an existing wall selected, Delete says "Deleted Wall 1". A rejected removal says nothing (in `delete-selection-command.test.ts`, with a dispatch that answers `rejectedOutcome(...)` of `editor/plan/rejected-outcome-test-support.ts`).
- **Sweeps and fixtures in the same step:** `announceDeleted` is optional, so the hand-made contexts compile as they are. `delete-selection-command.test.ts` gets a case in which the call names the removed elements and comes after the dispatch and the clear, and the cases of RED 13. A test that expects "Selection cleared" after a delete through the shell now expects the sentence of the delete. `Current`: `plan-overlay-live-region.test.tsx`, `element-handle` tests, `use-end-of-tool-sentence` tests.
- **Implementer may touch:** `editor/plan/plan-overlay.tsx`, `editor/plan/plan-overlay.css`, `editor/plan/handle-layer.tsx`, `editor/plan/proxy-listbox.tsx`, new `editor/plan/use-plan-focus.ts`; `bridge/react/scene-proxy-overlay.tsx`; `editor/commands/command.ts`, `editor/commands/use-command-context.ts`, `editor/commands/editor-commands.ts`, new `editor/commands/deleted-sentence.ts`.
- **GREEN approach:** `useKeptFocus` on the root of each overlay, which gets `tabIndex={-1}`. The successor is computed from the ids of the last render. The buttons of a handle carry the key of their element, so that the lost element says where to go. For the focus ring of the root use the rule of the entries (`2px solid var(--color-focus-ring)`, inset). `useCommandContext` reads the labels with `useElementLabels(graph)` and speaks through `useToolFeedback().show({ announcement })`; the labels of the closure are those from before the delete. An undo leaves the element that it removes in the selection, so `deleteSelection` works out the elements before the dispatch with `withoutMissingElements(session.getProject(), kinds, removable)`. It calls `announceDeleted` with them only when the outcome is not `rejected` and the list is not empty. What it dispatches and the clear of the selection stay as they are. `useKeptFocus` puts the focus on the root when `successorOf` gives undefined.
- **Commits:** `test: keep the focus on the plan when the focused element is deleted`, `fix: move the focus to a neighbor when the focused element goes and say what was deleted`.
- [ ] RED, GREEN, BLUE

### Cycle 7: A list shows a stored choice that it does not know

- **Behavior:** decision 10.
- **Kind:** red-green-blue.
- **Test files:** `editor/plan/unknown-choices.test.tsx` (new: opening type, room purpose, period, style), `editor/elements/bay/bay-window-unknown-type.test.tsx` (new), `editor/elements/bay/bay-inspector-unknown-type.test.tsx`, `editor/elements/roof/roof-gutter-liner.test.tsx`.
- **Public signatures:**

  ```ts
  // editor/design-system/unknown-option.tsx (new, with a story)
  /** An option for a stored value that a list does not hold: `label`, or "Unknown (<value>)". Nothing when `known`. */
  export function UnknownOption(props: {
    value: string
    known: boolean
    label?: string
  }): ReactElement | null
  // exist: labels "Opening type", "Purpose", "Period", "Style", "Window type", "Default window type", "Type", "Liner"
  ```

- **RED cases:**
  1. An opening of the type `door-from-a-plugin`: "Opening type" has the value `door-from-a-plugin` and shows "Unknown (door-from-a-plugin)". Nothing was sent.
  2. Picking the first door of that list sends one change to that door. After it the unknown option is gone.
  3. A room with the purpose `cloakroom`: "Unknown (cloakroom)". Picking "Untagged" sends `setRoomPurpose(target, undefined)`.
  4. The same for period and style with "Inherit".
  5. A facet window and the default window of a bay with an unknown type: the same as cases 1 and 2.
  6. A facet window of a known type that the list leaves out (a garden window): the option shows the name of the type, without "Unknown".
  7. A bay of an unknown type shows "Unknown (<type>)" after the registered ones.
  8. A gutter with an unknown liner: "Unknown (<liner>)", and the first liner can be chosen in one step.
  9. A known value adds no option, in each of the lists.
- **Sweeps and fixtures in the same step:** `bay-inspector-unknown-type.test.tsx`: the option text becomes `Unknown (${UNKNOWN_TYPE})`. Tests that count the options of a list stay as they are.
- **Implementer may touch:** new `editor/design-system/unknown-option.tsx` and its story, the design-system index; `editor/plan/opening-inspector.tsx`, `editor/plan/room-purpose-editor.tsx`, `editor/plan/room-period-editor.tsx`, `editor/plan/room-style-editor.tsx`, `editor/elements/bay/bay-facet-window-fields.tsx`, `editor/elements/bay/bay-inspector.tsx`, `editor/elements/roof/roof-gutter-fields.tsx`.
- **GREEN approach:** put the option last in each list, outside the option groups of the opening list. Ask the registry with `getEntry`. For the facet list, `known` is "is in the shown list", and `label` is the name of the type when the registry holds it.
- **Commits:** `test: show an unknown stored choice in the lists of the inspector`, `fix: show a stored choice that a list does not know in place of its first option`.
- [ ] RED, GREEN, BLUE

### Cycle 8: Chords reach the editor from a list, and marked text can be copied

- **Behavior:** decisions 11 and 12.
- **Kind:** red-green-blue. Hard: many cases.
- **Test files:** `editor/plan/keyboard-guard.test.ts`, `editor/shell/chords-from-a-control.test.tsx` (new, the whole shell), `editor/plan/copy-marked-text.test.ts` (new), `editor/plan/press-drops-marked-text.test.tsx` (new), `bridge/react/scene-pane-marked-text.test.tsx` (new), `editor/plan/plan-overlay.css.test.ts`, `bridge/react/scene-pane-shell.css.test.ts` (new, like `scene-nav-toolbar.css.test.ts`).
- **Public signatures:**

  ```ts
  // editor/plan/keyboard-guard.ts: the press in place of (target, key)
  export type KeyPress = Pick<KeyboardEvent, 'target' | 'key' | 'altKey' | 'ctrlKey' | 'metaKey'>
  export function ownsKeystroke(press: KeyPress): boolean
  // unchanged: fieldOwnsKey(target, key)
  // bridge/react/text-entry.ts (exported from bridge)
  /** Whether the target is a list, a checkbox, a radio button, or a slider: a control with no text to edit. */
  export function isChoiceControl(target: EventTarget | null): boolean
  // bridge/react/marked-text.ts (new, exported from bridge)
  /** Whether text on the page outside a field is marked. Spaces and line ends alone do not count. */
  export function hasMarkedText(): boolean
  export function dropMarkedText(): void
  ```

- **RED cases:**
  1. `ownsKeystroke` as a table. Targets: `select`, checkbox, radio, range, and inputs of type text, number, search, datetime-local, a textarea, an editable region, a button, the body. Presses: `z` with Ctrl, `z` with Cmd, `Z` with Shift and Cmd, `z` with Ctrl and Alt, `z` alone, Space, Enter and ArrowDown with and without Ctrl, Home and End, and Backspace, Delete, and Escape alone, with Ctrl, and with Cmd. The choice controls give up only the letters with Ctrl or Cmd and no Alt; a toggle gives up Escape too, with and without a modifier, as today. All others answer as today.
  2. Shell, an opening selected: change "Opening type" with the keyboard, press Mod+Z with the focus still on the list. The type is back and the list shows it. Mod+Shift+Z changes it again.
  3. The same on a checkbox of an inspector. On the opacity slider: two arrow presses, each fired as `input` and then `change` as the browsers do. One Mod+Z gives back the opacity from before the second press, and a second Mod+Z the one from before the first. A drag that has not ended (two `input` events and no `change`): one Mod+Z takes back the whole drag.
  4. With the focus on a list, Mod+K opens the palette and Mod+S saves once and has its default prevented.
  5. In a text field Mod+Z changes nothing in the project and keeps its default.
  6. Delete, Backspace, and the letters 1, 2, 3, T on a focused list change neither the project nor the view. Ctrl+Backspace on a focused list during a wall run keeps the run and its last segment, and Ctrl+Escape keeps the run and the Wall tool. (Choosing the tool clears the selection, so select the opening after the first points, as a click in the 3D view does, and focus "Opening type".)
  7. Marked text in a panel, a wall selected: Mod+C keeps its default, writes nothing to the clipboard store, and shows no notice. The same with an empty selection and with a room selected.
  8. No marked text, or only a space marked: Mod+C copies the wall as before.
  9. Marked text and the focus on an entry of the plan list: Mod+C copies the wall.
  10. Mod+X and Mod+V with marked text act on the plan as before.
  11. A press on the plan canvas drops the marked text, and Mod+C then copies the wall. The same for a press in the 3D pane.
  12. The stylesheets: `.plan-stage` in `editor/plan/plan-overlay.css` and `.scene-camera-pane` in a new `bridge/react/scene-pane-shell.css` have `user-select: none` and `-webkit-user-select: none`.
- **Sweeps and fixtures in the same step:** `keyboard-guard.test.ts`: calls of `ownsKeystroke` pass a press. `Current`: `use-keybindings.test.tsx`, `selection-key-actions-clipboard.test.ts` (its empty selection case has no marked text and keeps the prevented default), `escape-on-toggle-deselects.test.ts`, `dimension-escape-on-toggle.test.tsx`, `keyboard-guard-armed-*.test.ts`.
- **Implementer may touch:** `editor/plan/keyboard-guard.ts`, `editor/plan/selection-key-actions.ts`, `editor/plan/plan-view.tsx` (the press handler), `editor/plan/plan-overlay.css`; the callers of `ownsKeystroke`: `editor/commands/use-keybindings.ts`, `editor/plan/use-wall-keyboard.ts`, `editor/plan/use-escape-to-select.ts`, `editor/plan/use-dimension-tool.ts`, `editor/plan/use-calibration-arming.ts`; `bridge/react/text-entry.ts`, new `bridge/react/marked-text.ts`, `bridge/react/scene-pane-shell.tsx` and new `bridge/react/scene-pane-shell.css`, `bridge/index.ts`.
- **GREEN approach:** a chord is Ctrl or Cmd without Alt, with a key that is one printable character other than Space (`key.length === 1 && key !== ' '`). Backspace, Delete, Escape, Tab, the arrows, Home, End, and Enter stay with the control, also with Ctrl or Cmd; only the Escape that a toggle gives up today still passes. The 3D pane keeps its inline style, and `scene-pane-shell.tsx` imports the new stylesheet for the marking alone. `handleClipboardKey` returns before `preventDefault` for `c` when text is marked and the target is not a `[role="option"]`. The panes drop the marking in the capture phase of `pointerdown`. Leave `fieldOwnsKey` as it is, because the armed tools read it for keys without a modifier.
- **Commits:** `test: pass chords from a list to the editor and leave marked text to the browser`, `fix: undo from a focused list and copy the text that is marked`.
- [ ] RED, GREEN, BLUE

### Cycle 9: The thickness of a wall is the one that is drawn

- **Behavior:** decision 13.
- **Kind:** red-green-blue. Hard: a rule for stored data.
- **Test files:** `core/commands/handlers/wall-thickness-from-profile.test.ts` (new), `editor/elements/wall/wall-inspector-profile.test.tsx` (new, over `renderInspectorOn(project)`), `editor/plan/wall-thickness-editor.test.tsx`.
- **Public signatures:**

  ```ts
  // core/model/wall-rules.ts, rule 'wall/thickness-from-profile'
  export const WALL_THICKNESS_FROM_PROFILE_MESSAGE =
    'The construction profile of the wall sets its thickness'
  export function requireOwnThickness(wall: Pick<Wall, 'constructionProfile'>): void
  // editor/plan/wall-thickness-editor.tsx
  export interface WallThicknessEditorProps {
    // ... as today, and `thickness` is the drawn one:
    /** The construction profile sets the thickness, so the field cannot be typed in. */
    fromProfile?: boolean
  }
  // exist
  setWallThickness(floorId, wallId, thickness)
  effectiveWallThickness(node)
  ```

- **RED cases:**
  1. A wall of 114 mm with `solid-masonry-brick` in a metric project: "Thickness" shows the length of 231 mm, is read only, and is described by "The construction profile of the wall sets its thickness."
  2. Typing in it and Enter send nothing. The unit buttons still change the unit that is shown.
  3. `setWallThickness` on that wall is refused with the rule and the message; the project is unchanged.
  4. A wall with the profile `not-a-real-profile`: shows 114 mm, can be typed in, and the command stores 300.
  5. A wall with no profile: as today.
  6. A thickness that is not above zero on a wall with a profile: refused with `length/positive`, as for every wall.
  7. A command that names a wall that is not on the floor changes nothing, as today.
- **Sweeps and fixtures in the same step:** `core/commands/testing/extensions-fixture.ts`: the side wall gets `constructionProfile: 'platform-framed-drywall'`; run the tests under `core/` and `session/` and correct any count or number that moves with it. `core/commands/testing/other-rule-samples.ts`: `setWallThickness` on the side wall breaks the new rule. `core/model/rule-breaks-of-each-rule.test.ts`: `CANNOT_BE_STORED` gets the rule with "judges the thickness that a command sets". `Current`: `wall-commands.test.ts`, `rule-breaking-samples.test.ts`.
- **Implementer may touch:** `core/model/wall-rules.ts`, `core/model/rejection.ts`, `core/commands/handlers/wall-commands.ts`, `core/index.ts`; `editor/elements/wall/wall-inspector.tsx`, `editor/plan/wall-thickness-editor.tsx` and its story.
- **GREEN approach:** "known" is `resolveConstructionProfile(id) !== undefined`. The handler checks the positive length first, then the wall that it changes. The field gets `readOnly` and `notice` of `LengthField`, with the message and a period, and the `ignoreTyped` pattern of "Facet length". Pass `effectiveWallThickness(wallNode)`.
- **Commits:** `test: show the drawn thickness of a wall with a construction profile`, `fix: show the thickness that a construction profile gives and refuse to type over it`.
- [ ] RED, GREEN, BLUE

### Cycle 10: The catch radius can be emptied, and a pitch is read as it is written

- **Behavior:** decisions 14 and 15.
- **Kind:** red-green-blue. Hard: one reader with many forms.
- **Test files:** `editor/plan/snap-panel.test.tsx`, `editor/elements/pitch-entry.test.ts`, `editor/elements/pitch-field-written-forms.test.tsx` (new), `editor/elements/pitch-field-live.test.tsx`, `editor/elements/roof/roof-profile-fields.test.tsx`.
- **Public signatures:**

  ```ts
  // editor/elements/pitch-entry.ts
  parsePitch(text: string, units: UnitSystem): number | null            // exists: rise over run
  parsePitchOrLevel(text: string, units: UnitSystem): number | null     // exists
  /** Whether the text reads as a pitch, in range or not. */
  export function isPitchText(text: string): boolean                    // was isPitchNumber
  /** What to type: "Enter a rise in 12, such as 6 or 6/12, or an angle such as 30°." */
  export function pitchHint(units: UnitSystem): string
  // metric: "Enter an angle in degrees, such as 30, or a rise in 12 such as 6/12."
  ```

- **RED cases:**
  1. Catch radius 12: clear it, type `20`, Enter. Between the keys the store holds 12, and then 20. The field never shows a digit that was not typed.
  2. Type and Tab away: stored once. Empty and Tab: 12 is shown and stored. Escape during an edit: 12 is shown, and the Tab after it stores nothing.
  3. `0` and `-3` at Enter: the store clamps to 1 and the field shows 1. The same with 1 stored: `0{Enter}` shows 1. The arrow keys of the number field change the text, and Enter or blur stores it.
  4. A radius changed in the store shows in a field that is not being edited.
  5. Pitch table, both unit systems give the same value: `6/12`, `6:12`, `6 / 12`, `6 in 12`, `6in12`, `6 IN 12` are 0.5; `7.5/12` is 0.625; `35°`, `35 °`, `35 deg`, `35 degrees` are tan 35. A bare `6` is a rise in 12 in imperial and degrees in metric, as today.
  6. `4/10` is 0.4: any run above 0 is read. `6/0`, `6/`, `/12`, `6/12/3`, `6 in`, `6,5`, `0x10`, `1e1` are unreadable: `isPitchText` is false. `-6`, `-6/12`, and `-35°` read as numbers out of range: `parsePitch` gives null, `isPitchText` is true, and the field shows the range sentence. So do `-135` in metric and `-135°` in both systems, whose tangent is 1 and in range.
  7. `0/12` and `0°` are level in a field that takes a level plane, and out of range in one that does not.
  8. Field, imperial: `6/12{Enter}` stores 0.5 and the field shows "6". `abc{Enter}` stores nothing and shows the hint. `70/12{Enter}` shows the range sentence. The same three in metric with `35°`, `abc`, and `85°`: the field then shows "35.0", because `formatPitch` prints degrees with one decimal and this cycle keeps that. With 0.5 stored, `6/12{Enter}` sends nothing and shows "6".
  9. An emptied field at Enter or blur shows the hint.
  10. Live field: while `6/` is typed nothing is sent and nothing is said; `6/12` is sent after the pause; `6/` at blur shows the hint. An emptied field stays silent while it is typed in.
  11. The hint goes when a readable pitch is applied, and when the stored pitch changes from elsewhere.
- **Sweeps and fixtures in the same step:** `snap-panel.test.tsx`, "updates the catch radius from the number input", types and presses Enter. `editor/elements/roof/roof-profile-fields.test.tsx`, "says the range that Upper pitch takes, 0 included, for %s": split the case in Upper pitch. `abc` expects `pitchHint('metric')`, and `-1` still expects the range sentence. The range cases of `pitch-field.test.tsx` and `pitch-field-live.test.tsx` type numbers and stay. `pitch-entry.test.ts`, "refuses hexadecimal, exponent, and comma-decimal text": the texts stay refused. Rename `isPitchNumber` in its tests. Grep `pitchRangeMessage` and `pitchOrLevelRangeMessage`, not the text of the sentence.
- **Implementer may touch:** `editor/plan/snap-panel.tsx` and one new component module with a story for the radius field if the panel would grow too long; `editor/elements/pitch-entry.ts`, `editor/elements/pitch-field.tsx`.
- **GREEN approach:** the radius field uses `useFollowingText(String(pixelRadius))` and `answerEntryKey`, as the site fields do, and keeps `type="number"`. After an accepted entry call `settleOn` with the value that is now stored, not `settle`: for the radius the number that the store holds, for the pitch `formatPitch` of the value, also when it prints as the one shown. For the pitch, one function reads the text into a rise over run or a bare number, with an optional minus sign, and the unit system decides only the bare number. Refuse negative degrees before the tangent is taken, because it comes back into range. Keep `allowedRoofPitch` and the tolerance of the printed limit for degrees in both systems.
- **Commits:** `test: empty the catch radius while typing and read a pitch in its written forms`, `fix: store the catch radius when it is typed and read 6/12 and 35° as a pitch`.
- [ ] RED, GREEN, BLUE

---

## After the cycles

The coordinator does these, not a cycle.

**Pictures (story baselines, linux only).** These may move:

- `editor-elements-pitchfield--refused` and `editor-elements-pitchfield--live-edit-out-of-range`: expected not to move, because their stories type numbers out of range and keep the range sentence.
- `editor-snappanel--default`, `editor-underlaymenupanel--*`: the flyout now has the focus on "Load image" when it opens, so a story that opens it with a click may show a focus ring.
- New stories, which need a first baseline: `UnknownOption`, a wall thickness set by a construction profile, and a field for the catch radius if it became a component.
- Expected not to move: `editor-environmentpanel--*`, `editor-elements-wallinspector--default`, `editor-wallthicknesseditor--default`, `editor-openinginspector--*`, `editor-room*editor--default`, `editor-elements-bayinspector--*`, and every scene and home page picture. Explain any other picture that moves before it is committed.

Refresh with `.github/workflows/refresh-story-baselines.yml` on the pushed branch, before the pull request opens.

**Browser journeys** (`e2e/tests/`, in Chromium, Firefox, and WebKit). jsdom cannot show these:

- [x] Open the palette with the focus on a button that shows its effect, run a command with Enter: the button was not pressed.
- [x] `menu-keyboard.spec.ts`: Escape in the Export menu keeps the selection, and Escape in the Underlay flyout keeps a wall run. The focus is on the button of the menu.
- [x] Rename a saved scene from the keyboard with a wall selected.
- [x] Place, turn, and place again a library item from the keyboard. Look at the arrow keys on the pressed button: they move the marker and do not scroll the panel.
- [x] Delete three elements in a row from the keyboard, then undo; the focus ring is always visible.
- [x] Mark a text in the inspector with the mouse and copy it; press on the plan and copy the wall. Drag from the plan over a panel: no text is marked, also in WebKit.
- [x] In Chromium and Firefox: double-click a field to mark its text, press Tab to reach a button, select a wall, and press Mod+C: the wall is copied.
- [x] Change an opening type and undo with the focus still on the list. The journey sets the list with `selectOption`. Nobody checked the closed native list of WebKit on macOS.
- [x] The accessibility specs (`accessibility.spec.ts`, `scene-accessibility.spec.ts`) accept the two new groups.

**Documents.** Add the test files to ADR-0155 if its list of tests is kept up. Check whether the user guide names the catch radius or the pitch forms.

**On GitHub.** The twelve reports and the one about the undo keys have no issue yet. The pull request closes #1696.

## Open questions and their defaults

1. An unknown timezone in the Site field. Default: refuse it with a sentence. A list of the timezones to pick from needs its own design and is left out.
2. `EST` and `MST` are accepted. Default: keep, with the limit in the record, because the computer knows them and a project may mean the fixed offset.
3. The thickness of a wall with a construction profile. Default: read only with a reason, until #1413 brings the control for the profile.
4. Escape while the focus is outside an open menu. Default: it belongs to what has the focus, and the menu stays open. A press outside closes it as today.
5. Chords from a list. Default: all chords of the editor and the clipboard, and not only undo and redo.
6. Focus after an undo that brings the element back. Default: it does not move (issue #1696 asks for this).
7. Cut names nothing in the live region. Default: leave it; its notices are about what it could not take.
8. A pitch with a run other than 12, such as `4/10`. Default: read it as a ratio.
