# Correct the Camera, Walking, and File Reports Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository each cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor` or an empty marker commit. The coordinator runs `green:proof`; no other role does.

**Goal:** Correct nine confirmed defects: a color that blanks the 3D view, the 3D view offline after an update, a moved folder, zoom and pan after "Doorway", the first orbit step after a walk, two meanings of R, a held E, a missing notice for a file of a newer build, and a preset pressed in an empty scene.

**Architecture:** No schema change, no new command, no new control. Core gets the color that a stored color shows, one rule of the project check, and one test for a newer build. The engine's orbit facade gets a least working distance and one method. The bridge decides when the pivot and the steering flag change and which key presses the walk takes. Storage reads a folder once before it calls it reachable, and the worker classifies one more kind of request.

**Tech Stack:** TypeScript, React, Three.js (engine only), React Three Fiber (bridge), Vitest, Testing Library, Playwright (coordinator only).

**Design:** `docs/knowledge/decisions/ADR-0330-how-the-3d-camera-zooms-near-its-pivot-which-key-press-a-walk-takes-and-what-a-file-or-folder-reports.md`. Read it first; "rule N" below means its numbered rules. The notes in ADR-0064, ADR-0083, ADR-0170, ADR-0242, and ADR-0288 and the edit of the navigation spec are committed with it.

## Global Constraints

- `core/` imports no React and no Three.js. `session/` imports no React and no Three.js and uses no DOM global. `engine/` is the only importer of `three`; a bridge test takes Three.js classes from `engine/testing`. `bridge/` cannot import `editor/` or `storage/`. A test that needs editor and bridge together goes into `tests/cross-layer/`.
- ESLint limits: 40-line functions, 300-line files (blank lines and comments do not count), 3 parameters, complexity 10, no magic numbers. `session/handle/handle-test-kit.ts` may not grow.
- No schema revision and no change to a published schema folder.
- No em-dashes in new text; US spelling; no names of other planner products; invented test buildings only.
- Conventional Commits, subject at most 100 characters, no trailer of any kind. Author `Dan Moore <9156191+drmrd@users.noreply.github.com>`.
- Commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and `pnpm exec commitlint` by hand; never run `git stash`; node v22 first on PATH (`$HOME/.nvm/versions/node/v22.22.3/bin`). Heavy commands go through the script that the lane brief names.
- A `test:` commit changes test files and test support only. `refactor:` commits never edit test bodies. Only decision record number 0330 belongs to this work.
- The test author works from the signatures, the cases, and the facts in this plan. In a RED step that names a new export, `pnpm typecheck` fails until GREEN; that is expected.
- Where a test outside a list fails for the reason that the task states, update it in the RED step and name it in the report. Where it fails for another reason, stop.

## Order

Build the tasks in their order. Task 2 needs Task 1. Tasks 5 and 6 both change `engine/scene/orbit-controls.ts`. Tasks 7 and 8 both change `bridge/react/walk-session.ts`. The others do not depend on each other.

## Facts this plan relies on

From reading the branch at 655263a02. All nine reports are right about the code, and none is left out.

- `parseHex` (`core/color/hex.ts`) reads 3 or 6 digits, with or without `#`, and throws for anything else. `rasterPattern` calls it for each color. The schema asks only that `srgbHex` is a string. A plain color does not throw: three draws a CSS name such as `tan` in its own color, and draws white with a warning for a text that it cannot read, such as `#c8a070ff` or `c8a070`.
- `okLabToSrgb` does not hold its channels between 0 and 1, and `formatHex` writes such a channel as a text that is no hex color.
- The color picker and the paint panel get no recent colors today (`recent={[]}`), and no screen shows `project.palettes`. The chips therefore show only built-in colors, and `surfaceTint` covers every reader outside the pattern raster.
- `answerPrecachedFile` already looks in its own cache, then in other shell caches, then on the network. Only `classifyShellRequest` keeps the files of another build away from it.
- `SceneCameraRig` runs its effects in the order framing, preset, orbit, walk, depth range. All cleanups run before all effects of one commit.
- `FileSystemDirectoryHandle.requestPermission` answers `granted` for a folder that no longer exists. The first read then fails with `NotFoundError`, which `FileSystemDirectory.fileAt` turns into `undefined`, as for a file that is absent.
- An open dialog (`editor/design-system/use-focus-trap.ts`) stops a keydown at `document.body` in the bubble phase. A capture listener on the window still gets the key. `editor/plan/use-claim-backspace-while.ts` shows the pattern: claim in the capture phase, act in the bubble phase.

**Probe of the zoom (2026-12-26).** A throwaway script ran the pinned three 0.184.0 controls in jsdom, plain and with the subclass of Task 5, in a pane 600 px high with a field of view of 50 degrees. The pivot was 1 mm ahead of the camera.

| Step                                  | Plain controls         | With the subclass                               |
| ------------------------------------- | ---------------------- | ----------------------------------------------- |
| Three wheel steps in                  | camera moves 0.14 mm   | camera moves 300 mm, the pivot stays 1 mm ahead |
| One wheel step out after that         | 0.05 mm                | about 105 mm, the pivot stays                   |
| Pan by 60 px                          | less than 0.1 mm       | about 187 mm                                    |
| Four steps in from a distance of 2100 | 105, 100, 95, 90 mm    | 105, 100, 100, 100 mm                           |
| A primary drag                        | turns around the pivot | the same                                        |

The subclass used public members only. One wheel step near the pivot sent two change events, which is harmless: each one only asks for a frame.

## Review Focus

1. A color written as `#` and 3 or 6 digits gives the same object back, so no material and no cache entry changes for a sound project (Task 1).
2. The worker never answers a navigation, a `POST`, or another origin in the new class (Task 3).
3. Zoom and pan are the same as before when the pivot is 2000 mm away or more (Task 5).
4. The pivot moves ahead only when a walk ends. A mount in orbit mode keeps a saved pivot (Task 6).
5. The turn, Enter, and the arrow keys stay in the bubble phase; only the claim on R is in the capture phase (Task 7).
6. A new empty project never gets the notice about a newer build (Task 9).
7. A preset takes the camera in the same commit in which its pose lands, so the framing cannot run after it (Task 10).

---

## Part A: the 3D view does not draw

### Task 1: A color that cannot be read is drawn from its stored OKLab value

- **Defect:** `rgbaOf` in `core/patterns/pattern-raster.ts` throws for `tan` or `#c8a070ff`, and the 3D view goes blank. A plain color or tint with `#c8a070ff` draws white in 3D.
- **Behavior:** rules 1 and 2.
- **Public signatures (core, exported from `core/index.ts`):**
  - New: `shownColor(color: Color): Color` in `core/color/shown-color.ts`. It gives the same object back when `color.srgbHex` is `#` and 3 or 6 digits. When `parseHex` reads the text in another form (no `#`, spaces around it), it gives the color with `srgbHex` written as `#` and 6 digits, and `oklab` and `originalSpec` unchanged. Otherwise it gives a color made from `color.oklab` that keeps `originalSpec`, and the neutral color when `oklab` is absent or has a value that is not a finite number.
  - New: `NEUTRAL_COLOR: Color` in the same file, `#d8d4cc`.
  - `colorFromOkLab(oklab, originalSpec?)` keeps its form. Its `srgbHex` is now always `#` and 6 digits, also for a value outside sRGB.
  - `rasterPattern(motif, colors)`, `surfaceTint(treatment)`, `surfaceTintHex(treatment)`, and `PatternTextureCache.get(patternId, motif, colors)` keep their forms.
- **Test files:** `core/color/shown-color.test.ts`, `core/patterns/pattern-raster-unreadable-color.test.ts`, `core/model/surface-tint-unreadable-color.test.ts`, `engine/materials/pattern-unreadable-color.test.ts`.
- **RED cases** (an unreadable color is `{ ...colorFromHex('#c8a070'), srgbHex: 'tan' }`):
  1. `shownColor` of `tan`, of `#c8a070ff`, and of an empty text, each with the OKLab value of `#c8a070`, gives `srgbHex` `#c8a070`. `originalSpec` stays.
  2. A color with `#c8a070` or `#abc` gives the same object back (`toBe`). `c8a070` and `#c8a070` with a space on each side give `srgbHex` `#c8a070` and keep `oklab` and `originalSpec`.
  3. An unreadable hex with `NaN` in `oklab`, and one with no `oklab` at all (cast in the test), give `NEUTRAL_COLOR`.
  4. `colorFromOkLab({ L: 0.9, a: 0.4, b: 0.2 })` and one with a negative channel give 6 digits that `parseHex` reads.
  5. `rasterPattern` of a plank motif with an unreadable field color and with an unreadable line color gives the pixels of the readable pair. Use `pixelAt` and `colorBytes` of `core/patterns/pattern-raster-test-support.ts`.
  6. `surfaceTintHex` gives `#c8a070` for a solid, a tiled image, and a pattern with such a color, and for a solid whose text is `c8a070`. A pattern with no colors still gives `#d8d4cc`.
  7. `new PhysicalMaterialProvider({ paint }).material('top', floorRef)` for a floor with `plank` and the color `tan` gives a material whose map holds the raster of `#c8a070`. A second surface of the same provider still gets its own color.
  8. Two pattern surfaces whose colors are both `tan`, with different OKLab values, get different textures.
  9. The whole scene: `createFramedSceneReconciler` (used as `engine/scene-view/framed-scene-reconciler-reuse.test.ts` does) builds a floor with a `tan` plank finish and one wall, and the wall is in the scene.
- **Fixtures to update:** none expected.
- **Implementer may touch:** `core/color/shown-color.ts` (new), `core/color/color.ts`, `core/patterns/pattern-raster.ts`, `core/model/paint.ts`, `core/index.ts`, `engine/materials/pattern-texture.ts`.
- **GREEN approach:** a function beside `parseHex` that says whether a text can be read and does not throw (`core/color/hex.ts` may export it; add it to the touched files if so). Task 2 uses the same function. `shownColor` also looks at the form: a text that can be read but is not `#` and 3 or 6 digits is written again with `formatHex(parseHex(text))`. Hold each channel between 0 and 1 in `colorFromOkLab`. `rgbaOf` reads `shownColor(color).srgbHex`, `surfaceTint` returns `shownColor(...)`, and the cache key joins the shown hex values. `NEUTRAL_TINT` in `paint.ts` becomes `NEUTRAL_COLOR`, because `core/color` cannot import `core/model`.
- **Commits:** `test: draw a color that cannot be read from its stored value` / `fix: draw a color that cannot be read from its stored value`
- [ ] RED, GREEN, BLUE

### Task 2: A project with a color that cannot be read says so when it opens

- **Defect:** the file opens with no message, although a finish does not show what the file says.
- **Behavior:** rule 3. The existing notice about problems in the project counts one for each such surface.
- **Public signatures (core):** `ruleBreaksOf(project)` is unchanged in form. New rule name `'paint/readable-color'` with no detail. Each break has the message `The finish has a color that cannot be read` and `elements: []`, because the paint map is a value of the project.
- **Before the RED step:** a `docs:` commit changes section 10.4 of `docs/specs/2026-12-18-command-layer.md`, which this task would make false. ADR-0330 names the spec in its `sourceFiles`.
  - "One rule, `opening/head-below-wall-top`, is reported and never refused (ADR-0320)." becomes "Two rules, `opening/head-below-wall-top` (ADR-0320) and `paint/readable-color` (ADR-0330), are reported and never refused."
  - "`elements` is empty when the break is on a floor, a name, or the site." becomes "`elements` is empty when the break is on a floor, a name, the site, or the color of a finish."
- **Test files:** `core/model/paint-color-rule.test.ts`, `session/handle/open-with-an-unreadable-color.test.ts`.
- **RED cases:**
  1. A solid, a pattern with one bad color of two, and a tiled image with a bad tint each give one break. A pattern with two bad colors gives one.
  2. Two surfaces give two breaks. Sound paint and a project with no `paint` give none.
  3. A bad color in `project.palettes` gives none, since no finish shows it.
  4. A stored project with a `tan` finish opens, raises `breaks-rules`, and `handle.session.getProject()` still holds the text `tan`. The next save stores it unchanged.
- **Fixtures to update in the RED step:** one entry in `core/model/stored-other-breaks-test-support.ts` (it feeds `rule-breaks-of-each-rule.test.ts`), and `'paint/readable-color'` in the list of rules that no command refuses in `core/commands/rule-breaking-samples.test.ts`, with its comment.
- **Implementer may touch:** `core/model/rejection.ts`, `core/model/paint-rules.ts` (new), `core/model/rule-breaks-of.ts`, `core/color/shown-color.ts` (share the test of the text).
- **GREEN approach:** a rule function `requireReadableColors(treatment)` through `requireRule`, called once for each value of `project.paint`. Say in its comment that only the project check asks it, as `requireOpeningHeadWithinWall` does. Correct the comment of `ruleBreaksOf`, which names a head above the wall top as the only break that is only reported.
- **Commits:** `test: report a finish color that cannot be read when a project opens` / `fix: report a finish color that cannot be read when a project opens`
- [ ] RED, GREEN, BLUE

### Task 3: The 3D view opens offline from the cache of the version that waits

- **Defect:** after an update the page runs the new version while the old worker still controls it. The chunk of the 3D view has a new name that the old worker's list lacks, so the worker leaves it to the browser. Offline, the view does not open although the waiting worker has cached the chunk.
- **Behavior:** rule 11.
- **Public signatures (storage):** `ShellRequestClass` gains `'other-build'`. `classifyShellRequest(request, context)` gives it for a `GET` of the same origin that is no navigation, whose path starts with `/assets/` or `/packs/`, and that the list does not name. `startShellWorker(scope, manifestText)` is unchanged.
- **Test files:** `storage/service-worker/shell-request.test.ts`, `storage/service-worker/shell-worker-other-build.test.ts`.
- **RED cases:**
  1. The classes: `/assets/scene-NEW.js` and `/packs/p-1.0.0/assets/ab.glb` give `other-build`, with and without a query. A listed file stays `precached`. A navigation to `/assets/x.js`, a `POST`, another origin, `/not-listed.png`, and `/assetsx/a.js` give `not-handled`.
  2. The worker of build A runs, the cache of build B exists with `/assets/scene-B.js`, and the network rejects. The request for that file gets B's bytes. Build B has other file names than A.
  3. The same request with the network up is answered from the cache of B.
  4. A file that no cache has goes to the network once, and its answer comes back as it is, also a 404. With the network down the answer rejects.
  5. The worker writes to no cache during a fetch.
- **Fixtures to update in the RED step:** `shell-request.test.ts`, 'does not handle a model of an older pack version', now expects `other-build`. If the new file needs the harness of `shell-worker.test.ts`, move it into `storage/service-worker/shell-worker-test-support.ts` in the same step. The case with `/not-listed.png` there stays.
- **Implementer may touch:** `storage/service-worker/shell-request.ts`, `storage/service-worker/shell-worker.ts`, and the comment of `answerPrecachedFile` in `answer-shell-request.ts`.
- **GREEN approach:** a named list of the two folders whose names change with their content or version. `answerFetch` sends both `precached` and `other-build` to `answerPrecachedFile`.
- **Commits:** `test: open the 3D view offline from the cache of a waiting version` / `fix: open the 3D view offline from the cache of a waiting version`
- [ ] RED, GREEN, BLUE

## Part B: a project that does not open

### Task 4: A remembered folder that is gone says that it cannot be reached

- **Defect:** `BrowserFolderAccess.reopen` takes a granted permission as proof that the folder exists. A moved or renamed folder then looks like a folder with no plan file, the open gives `not-found`, and the user reads that the project is not stored in this browser, without the dialog that has Try again.
- **Behavior:** rule 13.
- **Public signatures (storage):** `reopen(id): Promise<FolderFiles | 'denied' | 'missing'>` is unchanged in form. After a granted request it reads one entry of the folder. `NotFoundError` gives `missing`, `NotAllowedError` and `SecurityError` give `denied`, and any other error rejects with the same object.
- **Test files:** `storage/filesystem/folder-access-failures.test.ts`, `session/flows/folder-that-was-moved.test.ts`.
- **RED cases:**
  1. A granted request and a listing that fails with each of the three names, by rejection and by throwing at once.
  2. A listing that fails with a plain error rejects with that object.
  3. An empty folder and a folder with files give `FolderFiles`. A spy shows that at most one entry was asked for.
  4. A denied request reads nothing.
  5. Session level, with a `BrowserFolderAccess` over `MapHandles` in place of `ports.folders`: `openRecent` of a project whose folder is gone gives `folder-unavailable`, and the current project stays open. `exportProject` gives `folder-unavailable` too. Before the correction both give `not-found`.
  6. After the folder is back, the same `openRecent` opens the project.
- **Fixtures to update in the RED step:** `StandInHandle` in `storage/filesystem/folder-access-test-kit.ts` gains `keys()`, an async iterator over an optional `names` list, empty by default, with `failing.keys`. The two tests that expect `FolderFiles` from a granted request then stay green. `storage/fs/fake-file-system-root-test-support.ts` has `keys()` already; a session test that uses it adds the permission methods to the handle. While the folder is gone, `keys()`, `getFileHandle`, and `getDirectoryHandle` of the handle in the session test all reject with `NotFoundError`, and `queryPermission` and `requestPermission` still answer `granted`. Putting the folder back ends the rejections.
- **Implementer may touch:** `storage/filesystem/folder-access.ts`, the comments in `storage/filesystem/folder-access-types.ts`.
- **GREEN approach:** `await handle.keys().next()` inside the `try` that maps the names of the errors, so that the request and the read share one mapping. The dialog, Try again, and the text for an export exist and need no change (`app/projects-screen-folders.test.tsx`, `app/card-action-text.ts`).
- **Commits:** `test: say that a remembered folder that was moved cannot be reached` / `fix: say that a remembered folder that was moved cannot be reached`
- [ ] RED, GREEN, BLUE

## Part C: the camera and the walk

### Task 5: Zoom and pan move the view by a useful distance near the pivot

- **Defect:** the controls zoom and pan by a share of the distance to the pivot, and "Doorway" makes that distance 1 mm. The same stall comes from zooming close to any pivot.
- **Behavior:** rules 4 and 5.
- **Public signatures (engine):** `createOrbitController(camera, domElement): OrbitController` is unchanged in form. New: `LEAST_WORKING_DISTANCE_MM = 2000` and `LEAST_PIVOT_DISTANCE_MM = 1` in `engine/scene/orbit-controls.ts`, both exported from that file for the tests. One wheel step is `new WheelEvent('wheel', { deltaY: -100, cancelable: true })` on the pane, and a zoom in has a negative `deltaY`.
- **Test files:** `engine/scene/orbit-controls-near-pivot.test.ts`, `engine/scene/orbit-controls-test-support.ts` (new: `measuredPane`, `cameraAbovePlan`, `controllerOn`, and the drag helpers, moved out of `orbit-controls.test.ts`).
- **RED cases** (the pivot is 1 mm ahead of the camera, unless a case says another distance):
  1. One wheel step in moves the camera between 50 and 200 mm along its line of sight. Its direction does not change. The pivot is 1 mm ahead of it.
  2. One wheel step out moves the camera back between 50 and 200 mm. The pivot stays.
  3. Three steps in and three out leave the camera within 50 mm of its start.
  4. A primary drag keeps the camera 1 mm from the pivot and does not move the pivot.
  5. A secondary drag of 60 px moves the camera and the pivot together, as far as the same drag with the pivot 2000 mm away (tolerance 1 mm).
  6. From 50 mm, one large step in (`deltaY: -1000`) never puts the camera beyond the pivot or turns it around.
  7. From 8000 mm, a step in, a step out, and a pan give what the plain `OrbitControls` of three give, to 6 digits. The test builds one beside it.
  8. From 2100 mm, each of 30 steps in moves the camera at least 90 mm.
  9. A listener of `onChange` hears a wheel step near the pivot.
  10. A slow scroll of a trackpad: one step with `deltaY: -1` moves the camera between 0.5 and 2 mm, and 100 of them move it within 10 mm of one step with `deltaY: -100`.
- **Fixtures to update in the RED step:** `engine/scene/orbit-controls.test.ts` imports the moved helpers; its cases do not change. `bridge/react/level-camera-after-a-view.test.ts` has its own helpers and stays as it is.
- **Implementer may touch:** `engine/scene/orbit-controls.ts`, or a new `engine/scene/near-pivot-orbit-controls.ts` for the subclass.
- **GREEN approach:** a subclass of `OrbitControls` that overrides `update`. It measures the distance to the pivot before and after `super.update()`; only a zoom changes that distance, so their ratio is the zoom factor. When the distance before was below 2000 mm and the ratio is not 1 (compare with a tolerance of 1e-9; a step with a `deltaY` of 1 changes the ratio by only 0.0005), the new distance is `before + (ratio - 1) * 2000`. When that is below 1 mm, move the pivot ahead by the difference and keep 1 mm. Place the camera on the same line and call `super.update()` again. At the end set `panSpeed` to `max(1, 2000 / distance)`. The base constructor calls `update`, so the override may not read a field of the subclass. Use no private member of three.
- **Commits:** `test: move the view by a useful distance when zooming near the pivot` / `fix: move the view by a useful distance when zooming near the pivot`
- [ ] RED, GREEN, BLUE

### Task 6: The first orbit step after a walk starts from the present view

- **Defect:** the orbit pivot stays where it was before the walk, so the first drag or wheel step turns the view back to it. Plan and back during a walk saves the same old pivot.
- **Behavior:** rule 6.
- **Public signatures:**
  - New on `OrbitController` (engine): `aimAhead(): void`. It puts the pivot on the camera's line of sight, `LEAST_PIVOT_DISTANCE_MM` ahead. The position and the direction of the camera do not change.
  - `OrbitCameraControls` keeps its props. It calls `aimAhead` when `enabled` goes from false to true, and before it reads the pivot for `onLeave` or for a rebuilt controller while `enabled` is false.
- **Test files:** `engine/scene/orbit-controls-aim-ahead.test.ts`, `bridge/react/orbit-camera-controls-after-a-walk.test.tsx`, `bridge/react/orbit-after-a-walk.test.ts` (real controls, with `stepWalkFrame` as in `level-camera-after-a-view.test.ts`).
- **RED cases:**
  1. Engine: with a camera that was moved and turned after the last `setTarget`, `aimAhead` leaves its position and direction equal to 6 digits, for a level look, a look up of 60 degrees, and a look down of 60 degrees. `getTarget` is 1 mm ahead.
  2. The wrapper: `enabled` false, then true, calls `aimAhead` once. A first mount with `enabled` true calls it never, also in strict mode, and the saved pivot stays. A change from true to false does not call it.
  3. An unmount while `enabled` is false reports the pivot that `aimAhead` gave. An unmount while it is true reports the pivot that the controls held.
  4. Real controls: orbit around a house, walk and turn for some frames, aim ahead. One wheel step moves the camera along the direction of the walk. A drag of one pixel turns the view by less than 1 degree. The horizon is level.
- **Fixtures to update in the RED step:** `FakeController` in `bridge/react/orbit-camera-controls.test.tsx` gains `aimAhead`. `bridge/react/scene-camera-rig.test.tsx` replaces the whole component and needs no change.
- **Implementer may touch:** `engine/scene/orbit-controls.ts`, `bridge/react/orbit-camera-controls.tsx`.
- **GREEN approach:** `camera.getWorldDirection` after `updateWorldMatrix`, then set the target and call `update`. In the wrapper, hold `enabled` in a ref, and compare with the last value in the effect that calls `setEnabled`.
- **Commits:** `test: start the first orbit step after a walk from the present view` / `fix: start the first orbit step after a walk from the present view`
- [ ] RED, GREEN, BLUE

### Task 7: One press of R turns the ghost or shuts the doors, never both

- **Defect:** in the split view, the furniture and Chimney tools and the walk each listen for R on the window, and all of them act. With the furniture tool and nothing chosen, R turns a ghost that is not there.
- **Behavior:** rules 8 and 9.
- **Public signatures:**
  - `useFurnitureKeyboard({ armed, rotateArmed }: { armed: boolean; rotateArmed: () => void })` in `editor/plan/use-furniture-keyboard.ts`. `armed` replaces `tool` and is true while a chosen piece can be placed.
  - `useChimneyToolKeys(actions)` keeps its form. Both claim the R that they use with `preventDefault` in the capture phase, and turn the ghost in the bubble phase, so that an open dialog still holds the turn back.
  - `walkKeyHandlers(session).onKeyDown(event)` keeps its form and ignores an event whose `defaultPrevented` is true. A modifier key still releases the movement first.
- **Test files:** `tests/cross-layer/r-key-with-a-tool-beside-a-walk.test.tsx`, `editor/plan/use-furniture-keyboard.test.ts`, `bridge/react/walk-camera-controls.test.ts`.
- **RED cases** (send each key from `document.body` with `bubbles: true, cancelable: true`, `key: 'r'` and `code: 'KeyR'`; mount `WalkCameraControls` as `bridge/react/walk-keys-and-fields.test.tsx` does, with a door open):
  1. A chosen piece of furniture beside a walk: R turns the ghost once, and `onOpenDoors` is not called. Run it with the tool mounted before the walk and after it.
  2. The Chimney tool beside a walk: the same for R and for Shift+R, in both orders of mounting.
  3. The furniture tool with nothing chosen: R shuts the doors and turns nothing.
  4. No tool: R shuts the doors.
  5. R in a text field does neither. Control+R does neither.
  6. The tool unmounts, and the next R shuts the doors.
  7. The handler alone: a prevented KeyR, KeyE, and KeyW change nothing. An unprevented one works as before.
  8. The Chimney tool still places on Enter once, and an Enter on a focused ordinary button still places nothing.
  9. With an element that uses `useFocusTrap` mounted and a button in it focused, R turns no ghost and shuts no door, for the furniture tool and for the Chimney tool. Send this R from the button. The case passes before the correction too; it keeps the turn out of the capture phase.
- **Fixtures to update in the RED step:** the five calls in `editor/plan/use-furniture-keyboard.test.ts` pass `armed`. The case for another tool becomes the case with nothing armed. The keys of the Chimney tests come from `userEvent` and need no change.
- **Implementer may touch:** `editor/plan/use-furniture-keyboard.ts`, `editor/plan/use-furniture-layer.ts`, `editor/elements/chimney/use-chimney-tool-keys.ts`, `bridge/react/walk-session.ts`.
- **GREEN approach:** each tool gets one small capture listener, `useArmedToolKeydown(armed, claim, { capture: true })`, that only calls `preventDefault` on an R that the tool will use, with the same guards as the turn (text field, modifiers). The turn stays in the bubble listener, which does not look at `defaultPrevented`. The Chimney tool keeps its one bubble listener as it is. `use-furniture-layer.ts` passes `armedUnderTool(tool, armed) !== null`. `belongsElsewhere` in the walk reads `defaultPrevented`. The hint "R to rotate" in the library is then right, and the selection keyboard stays as it is.
- **Commits:** `test: turn the ghost or shut the doors with one press of R` / `fix: turn the ghost or shut the doors with one press of R`
- [ ] RED, GREEN, BLUE

### Task 8: Holding E changes a door once

- **Defect:** `walkKeyHandlers` toggles on every key event, and a held key repeats, so the door opens and shuts until the key is let go.
- **Behavior:** rule 10.
- **Public signatures:** `walkKeyHandlers(session).onKeyDown(event)` is unchanged in form. It reads `event.repeat`.
- **Test files:** `bridge/react/walk-camera-controls.test.ts`, `bridge/react/walk-interaction-sashes.test.ts`.
- **RED cases:**
  1. E on a door and then ten events with `repeat: true`: the door is open, and `onOpenDoors` was called once.
  2. The same on a sash of a window. Use the nodes of `bridge/react/walk-interaction-test-support.ts`.
  3. A second press after the release shuts it.
  4. A repeated event alone, as when the key was held before the walker faced the door, changes nothing.
  5. W with `repeat: true` keeps the walker moving.
- **Fixtures to update:** none expected.
- **Implementer may touch:** `bridge/react/walk-session.ts`.
- **GREEN approach:** return early for a repeated E. If `onKeyDown` passes the limit of 40 lines, move the branch for E into its own function.
- **Commits:** `test: change a door once while E is held` / `fix: change a door once while E is held`
- [ ] RED, GREEN, BLUE

## Part D: what the editor says and what a preset does

### Task 9: An imported or restored project of a newer build shows its notice

- **Defect:** an ordinary open says that a newer version saved the project. `createdProject` in `session/handle/read-for-open.ts` and `session/flows/restore-snapshot.ts` say false without looking.
- **Behavior:** rule 12.
- **Public signatures:**
  - New in core, exported from `core/index.ts`: `isSavedByNewerBuild(project: Project): boolean`, true when the stored revision is above the revision of this build.
  - `importFile`, `restoreSnapshot`, and the flows for recovery copies and second files keep their forms. The handle raises `saved-by-newer-build` to its first `onNotice` listener.
- **Test files:** `core/format/codec/saved-by-newer-build.test.ts`, `session/flows/new-project-from-a-newer-build.test.ts`, `session/flows/restore-snapshot-newer-build.test.ts`.
- **RED cases** (`documentOfHigherRevision()` of `tests/storage/conformance/conformance-documents.ts` gives the bytes):
  1. The function: a revision above, equal, and below; a missing one and one that is a text give false.
  2. An import of a `.json` file and of a `.building` archive of a higher revision each raise the notice once. A file of this build raises none.
  3. A restore of a snapshot of a higher revision raises it on the new handle. A sound snapshot raises none.
  4. A recovery copy opened as a new project, and a second file opened as a new project, raise it.
  5. A new empty project raises none.
  6. The imported project keeps its unknown fields and its revision in the first save.
- **Fixtures to update:** none expected. An import test that compares the full list of notices for a document of a higher revision changes in this step.
- **Implementer may touch:** `core/format/codec/revision.ts`, `core/format/codec/decode-document.ts`, `core/repairs/find-repair-offer.ts` (both use the one function), `core/index.ts`, `session/handle/read-for-open.ts`, `session/flows/restore-snapshot.ts`.
- **GREEN approach:** `createdProject` calls `create()` once, holds the project, and asks the function. The restore passes `restored.value.savedByNewerBuild` on.
- **Commits:** `test: say that a newer version saved an imported or restored project` / `fix: say that a newer version saved an imported or restored project`
- [ ] RED, GREEN, BLUE

### Task 10: A preset pressed in an empty scene leaves the automatic framing on

- **Defect:** `applyPreset` marks the camera as steered at once, but a preset has no pose in an empty scene. The first wall is then not framed.
- **Behavior:** rule 7.
- **Public signatures:**
  - `useSceneNavigation()` is unchanged in form. `applyPreset(preset)` only makes a new `presetRequest`. `notePresetApplied(pose)` stores the pose and sets `userControlled` to true.
  - `PresetCamera` keeps its props. It calls `onApplied` only when it moved the camera, and it moves nothing when `boxes.bounds` or `boxes.framingBounds` is null or has no size.
- **Test files:** `bridge/react/preset-in-an-empty-scene.test.tsx`, `bridge/react/use-scene-navigation.test.tsx`, `bridge/react/scene-camera-effects.test.tsx`.
- **RED cases:**
  1. Under the real navigation state, as `frame-camera-entry.test.tsx` mounts it, with `FrameCamera` and `PresetCamera` and null bounds: press each of `top`, `north`, `south`, `east`, `west`, `entrance`, and `doorway`. `userControlled` stays false. Then give the boxes of a house: the camera is at the framed pose.
  2. The boxes that come later do not run the old request.
  3. The same press with a house in the scene: the camera is at the preset pose, `userControlled` is true, and new boxes do not move it.
  4. Bounds of one point move nothing and report nothing.
  5. A preset in a scene that the user steered already leaves the camera and `userControlled` as they are when it has no pose.
  6. "Entrance" with no front leaves the framing on.
- **Fixtures to update in the RED step:** in `use-scene-navigation.test.tsx`, 'takes camera control and requests the named preset when a preset is applied' splits into the request (`userControlled` still false) and the applied pose (true). In `use-scene-navigation-saved-camera.test.tsx`, 'keeps the camera of a pane steered by a camera preset alone' also calls `notePresetApplied`.
- **Implementer may touch:** `bridge/react/use-scene-navigation.ts`, `bridge/react/scene-camera-effects.tsx`.
- **GREEN approach:** one callback that writes the pose to the store and sets the flag. A small test for a box with no size at the top of `poseForRequest`.
- **Commits:** `test: keep the automatic framing when a preset has nothing to show` / `fix: keep the automatic framing when a preset has nothing to show`
- [ ] RED, GREEN, BLUE

---

## After the cycles (coordinator)

- [ ] Scene and story baselines: none should move. Explain any move before it is committed.
- [ ] Browser journeys, as `test(e2e):` commits, each with a fresh build and its own port:
  1. `e2e/tests/offline-shell-update.spec.ts`: give the second build a renamed 3D chunk (the file, and each reference to it), reload with a waiting worker, stop the server, and open the 3D view. The spec changes only `index.html` today.
  2. "Doorway", one wheel step, and a drag: the picture changes by a visible amount, and the drag turns around the standing point. This is also the journey that #594 asks for.
  3. Walk, change to orbit, and turn the wheel by one step: the view does not swing. The same after Plan and back.
  4. Split view with a walk and a chosen piece of furniture: R turns the ghost and an open door stays open. Playwright repeats a key when `keyboard.down` is called again, so the same spec can hold E.
- [ ] Try a real moved folder by hand in a Chromium browser: move the folder, open the card, read the dialog, move it back, and press Try again. The test double can only imitate the browser's error.
- [ ] Changes to `storage/service-worker/` select the worker specs in CI. Check that all three browser projects ran `offline-shell.spec.ts`.

## Open questions and their defaults

1. The least working distance. Default: 2000 mm, about 100 mm for one wheel step.
2. What a drag does after a walk. Default: it turns on the spot, as after "Doorway". "Reset view" or a preset goes back to a view around the house.
3. R with a tool and a walk at the same time. Default: the tool first, also while the walk holds the pointer.
4. The preset buttons in an empty scene. Default: they stay available and do nothing.
5. An unreadable color. Default: the existing notice counts it, and no panel names the surface.
6. The notice about a newer build after a restore. Default: it shows again, because the restored copy is a new handle.

## Left out, with the reason

- **A panel that lists each problem of a file and leads to its element:** it needs its own design. The breaks carry what such a panel would show.
- **Merging orbit and walk into one mode:** #1495. Task 6 removes the jump that it also names.
- **One keyboard router:** #1521 and #1512. The rules of Tasks 7 and 8 are what that router has to keep.
- **An error boundary around each pane:** #1532. It limits the damage of a fault such as Task 1, and does not replace the correction.
- **A button to reload into the new version:** #1228.
- **The wording of the card for a folder that cannot be reached:** #998.
