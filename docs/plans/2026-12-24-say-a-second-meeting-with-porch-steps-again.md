# Say a Second Meeting with Porch Steps Again Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review` with `pnpm green:proof --commit HEAD` in the background, then `/refactor` or an empty marker commit.

**Goal:** When an edit makes the house run into porch steps while the message of an earlier meeting still shows, the person gets a new message, also when it reads the same. The search behind the message does less work.

**Architecture:** The hook that shows the message takes its earlier toast away and asks for a new one, so the notification provider gives each message its own id. The search in `core/` returns early when nothing it reads has changed, works out each flight once, and looks at the earlier project only for a flight that meets something now.

**Tech Stack:** TypeScript, Vitest, React, Testing Library.

**Design:** `docs/knowledge/decisions/ADR-0333-steps-of-a-porch-that-a-person-places-keep-clear-of-the-house.md`, decision 9. Read it first.

## Global constraints

- Nothing else about the message changes: its text, its severity, its 4 seconds, the edits that give it, and the order bay, chimney, wall. An undo still leaves it until it fades.
- `core/` imports no React. The hook stays in `editor/`. The notification store, the provider, and `ToastRegion` stay as they are.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers outside tests.
- No em-dashes in new text; US spelling; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no trailers. Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand. Never run `git stash`.
- The change in `core/porch/` belongs in the refactor commit and not in the fix commit. No RED test runs those lines for a reason of its own, so the proof of the fix commit would fail on them.

## Facts from the code (checked on 2026-12-29 with a prototype that is not committed)

- `useStepsInTheWayToast` gives `warning` the fixed id `steps-in-the-way`. The store puts a notification with a known id in the place of the old one, and `ToastRegion` uses the id as the React key. The same id with the same text therefore changes nothing on the page.
- `warning(message)` without an id gives the toast a new id and returns it. `dismiss(id)` does nothing for a toast that is gone.
- A dismissal and a new toast in one event reach the page together: the old `role="status"` node goes and a new one comes.
- `MAX_VISIBLE_TOASTS` is 3, and a fourth toast pushes the oldest out. The old message has to go before the new one comes, or it costs another toast its place.
- `App` keeps one `NotificationProvider` for all projects, and the editor shell mounts again for each session. A new hook does not know the toast of the one before it. If the message stayed when a project closes, a meeting in the next project could show two. The fixed id hides this today.
- The search reads `floors` and `chimneys`, and of `site` only the grade. `porchContextOf` calls `resolveGradeElevation(project.site)`, and `houseSolids` takes `floors`, `site`, and `chimneys` and also reads only the grade of `site`. The porches are inside `floors`.
- Each command replaces whole top-level slices, so `floors` and `chimneys` are the same objects after an edit that does not touch them. `site` is a new object when only the north bearing changes, so the early return has to compare the grade and not the object.

---

### Cycle 1: A second meeting shows a new message (tdd)

- **Behavior:** each meeting shows a toast of its own and takes the one before it away. One message shows at a time. When the session of the hook ends or changes, its message goes with it.
- **Test file:** changed `editor/elements/porch/use-steps-in-the-way-toast.test.tsx`.
- **Implementer may touch:** `editor/elements/porch/use-steps-in-the-way-toast.ts` for the fix commit. The refactor commit may also touch `core/porch/house-newly-met-by-steps.ts` and `core/porch/flight-beside-house.ts`.
- **Public signatures, all as they are now:**

  ```ts
  // editor/elements/porch/use-steps-in-the-way-toast.ts; needs EditorSessionProvider and NotificationProvider
  export function useStepsInTheWayToast(): void

  // editor/design-system/notifications/use-notifications.tsx
  export function NotificationProvider(props: { children: ReactNode }): JSX.Element
  export function useNotifications(): NotificationApi // info(message: string): string shows another toast

  // editor/design-system: ToastRegion draws each toast as one node with role="status"
  // core: addBay(floorId, bay), moveBay(floorId, bayId, position), addChimney(chimney)
  // session/testing: createEditorSession(project), with dispatch(command) and undo()
  ```

- **Fixtures, all present:** `houseWith`, `porchOf`, `flight`, `boxBay`, `IN_FRONT` from `core/porch/flight-beside-house-test-support.ts`; `southBay` from `core/bay/bay-house-test-support.ts`; `EAST_STACK` as in the file now. `southBay()` stands at 4000, in the way of the steps of `houseWith()`, and is clear of them at 6000. The message comes in a microtask, so put each edit in an `await act(async () => { ... })` of its own. `renderTheToasts` in the test file may change to give the session, a way to render again, and other toasts.
- **RED cases, with the real `NotificationProvider` and `ToastRegion`:**
  - A table of second meetings of the same kind. For each, keep the node `screen.getByRole('status')` after the first meeting. After the second one, `getByRole('status')` finds exactly one node, it is not the kept node, and it reads "The porch steps now run into a bay window."
    - `southBay()` is added, moved to 6000, and moved back to 4000;
    - `southBay()` is added, the edit is undone, and the same bay is added again;
    - on `houseWith({ porches: [porchOf(IN_FRONT, [flight('south', 3000)])] })`, `boxBay({ id: 'a', position: 4400, depth: 1500 })` is added, and then `boxBay({ id: 'b', position: 2500, depth: 1500 })`.
  - The message goes with its project. After a meeting, render again with a session on another `houseWith()` in `EditorSessionProvider`, under the same `NotificationProvider`: no status node is left. A bay added in the new session gives one message.
  - Other toasts keep their places. Two `info` toasts show, then `southBay()` is added, then `EAST_STACK`: three status nodes, the two others and the message about the chimney. This passes already, because the fixed id takes the same place. It has to stay green, and it fails for a hook that shows the new toast before it dismisses the old one.
  - The cases in the file now stay as they are.
- **Sweeps and fixtures to change in the same step:** none. No other test reads the id `steps-in-the-way`. `editor/shell/editor-shell-steps-in-the-way.test.tsx` reads the text only.
- **GREEN approach:** remove the constant with the id. Inside the effect keep `let takeAway = () => {}`. For each meeting call `takeAway()` first, then `const id = warning(text)`, then set `takeAway = () => dismiss(id)`. The cleanup of the effect stops the follower and calls `takeAway()`. The effect depends on `[session, warning, dismiss]`. A comment says why each meeting gets a new toast and why the old one goes first. This form needs no test for "is there an old message", so no branch is left that a test cannot reach. Change nothing in `core/`.
- **Commits:** `test: expect a new message each time the house runs into porch steps` / `fix: show a new message each time an edit makes the house run into porch steps`

**BLUE: compare the house with the steps less often.** The refactor commit of this cycle holds the work below besides the findings of the review. The reviewer copies this list into the refactor items. No behavior changes, and no test can fail for it without counting calls, so it has no cycle of its own.

1. In `core/porch/flight-beside-house.ts`, add `solidsMetByFlight(porch, flight, context): HouseSolid[]`, which gives every solid that the flight meets. It takes the intervals of the flight once, for all solids. `solidMetByFlight` becomes `solidToName(solidsMetByFlight(...))`, and `solidMetAt` uses the same filter, so the rule for a meeting is written once. A solid that meets the treads and a cheek wall is in the list twice; the comment says so. The callers here compare ids and name one solid, so that changes nothing for them. Do not export it from `core/index.ts`.
2. In `core/porch/house-newly-met-by-steps.ts`, `solidsMetBy` calls `solidsMetByFlight` with the whole context.
3. `houseSolidNewlyMetBySteps` returns undefined at once when `floors` and `chimneys` are the same objects in both projects and `resolveGradeElevation(site)` is the same number. Put the three in one named function whose comment says that these are all the parts that the search reads.
4. For each flight, take the partner in `before` first, then the solids that the flight meets now. If there are none, stop there. Work out what the partner met only after that.

- The tests that hold the early return exist, and none changes. With each comparison taken out in turn, these failed: for `floors`, "a bay window is added on the floor below the porch" in `core/porch/house-newly-met-by-steps.test.ts`; for `chimneys`, "a chimney is added" in `editor/elements/porch/follow-steps-in-the-way.test.ts`; for the grade, "the grade goes down, so the steps reach out to a bay window" in the first file.
- Measure one comparison with the timing probe of the branch review, before and after, and give the times in the report of the step, not in the repository.
- Scoped tests: `core/porch/house-newly-met-by-steps`, `core/porch/flight-beside-house`, `core/porch/new-flight-beside-house`, `core/commands/handlers/porch-steps-beside-house`, `core/commands/handlers/set-porch-steps-beside-house`, `editor/elements/porch/follow-steps-in-the-way`, `editor/elements/porch/use-steps-in-the-way-toast`, `editor/shell/editor-shell-steps-in-the-way`.
- **Commit:** `refactor: compare the house with porch steps only after a change that counts, once a flight`
- [ ] RED, GREEN, BLUE

---

## After the cycles

For the coordinator:

- **Journey.** The journey that the plan `docs/plans/2026-12-24-show-unknown-choices-alike-and-name-steps-under-a-bay.md` asks for (porch with side steps, place a bay, read the message, undo, place the bay again) can now expect a new status node at the second placement and exactly one message.
- **Pictures.** None moves. The toast looks the same, and no geometry changes.
- Compare decision 9 of ADR-0333 with the result.

## Choices and their defaults

1. The message goes when its project closes. Default: yes. It speaks of a house that is no longer on the screen, and with an id for each message it could otherwise stand beside the first message of the next project.
2. The message stays after an undo ends the meeting, until it fades. Default: leave it, as the earlier plan decided.
3. The early return compares the grade and not the `site` object. Default: the grade, so an edit of the north bearing, the location, or the time zone also ends at once.

## Left out

- Sharing the solids of the house between flights, or keeping what `after` met for the next comparison. The prototype with the four points above already takes the comparison to a small part of its time, and a stored result would have to follow undo and redo.
- Rejecting a solid by its box before the exact test.
- The other two fixed ids of toasts. `save-failure` reports a state and not an event, and is taken away when a save works. `removed-floor` has the same gap in one rare case: the active floor is removed, the removal is undone, and the same floor is removed again within 4 seconds. That is a follow-up.
