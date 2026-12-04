# Plan: free a replaced ground texture after the last frame that drew it

Issue #1150. Owner decision (29 November 2026): a replaced texture is freed from the frame loop
after the last frame that drew it, by the ADR-0226 rule, and the decision is recorded as an update
to ADR-0238 with a test.

## What changes

Today `useGroundTexture` disposes its texture cache in the react-dom effect cleanup. With a scene
attached, React Three Fiber commits the new scene root at least one task later, so a frame in that
gap can draw (and upload again) a texture whose bitmap is already closed.

1. `useGroundTexture(reference, source, retire?)` gains an optional third parameter,
   `retire: (free: () => void) => void`. When it is given, the effect cleanup no longer calls
   `cache.dispose()`; it passes `() => cache.dispose()` to `retire`. The cancelled flag and the
   settled-state guards stay as they are. Without `retire` (the scene harness, which remounts per
   state under ADR-0197) the hook behaves exactly as today.
2. `useGroundGrass(retire?)` passes `retire` through.
3. `useFramedScene` passes a stable `retire` that adds the free function to a set of retired
   texture frees kept in `SceneReleaseState` (`bridge/react/use-framed-scene.ts`). The set drains
   by the release rule of ADR-0226:
   - while no scene is attached, after the commit (the existing passive effect in
     `useSceneRelease`);
   - while a scene is attached, when `onSceneAttached` reports the scene the latest reconcile
     returned;
   - when the attached scene already is the latest one, after the commit. This is the common
     case: a texture change with an unchanged graph returns the cached `FramedScene` with its
     ground plane swapped in place during render, so `LiveSceneRoot` never reports it again. The
     release state therefore remembers which scene is attached;
   - on unmount, a microtask after the cleanup, beside the waiting reconcilers
     (`disposeAllIfUnmounted`).
4. A dated note in ADR-0238 ("Known limits" and "The hook builds one cache per effect run")
   records the decision and points at the test. Lands last as a `docs:` commit.

If `use-framed-scene.ts` nears the 300-line limit, the release-state helpers may move to a new
`bridge/react/scene-release-state.ts`.

## Behaviors (one red-green-blue cycle each, in order)

1. With a scene attached, when the ground texture reference and the graph change in one update,
   the replaced texture's bitmap stays open until `onSceneAttached` reports the new latest scene,
   and is closed then.
2. With a scene attached, when only the ground texture reference changes (the cached scene is
   returned with its plane swapped in place, so no new attach comes), the replaced texture's
   bitmap is closed after the commit without another `onSceneAttached`.
3. On unmount with a replaced texture still waiting for an attach, its bitmap is closed a
   microtask after the cleanup.

Tests drive the real `useGroundTexture` through `useFramedScene` by mocking `./use-ground-grass`
to call it with a reference held in a test variable, decode with `stubImageDecoding()`, and play
the library root with `onSceneAttached` as `use-framed-scene-dispose.test.tsx` does. A new test
file, for example `bridge/react/use-framed-scene-texture-release.test.tsx`, keeps the existing
files under 300 lines.

## File fence

- Implementation: `bridge/react/use-ground-texture.ts`, `bridge/react/use-ground-grass.ts`,
  `bridge/react/use-framed-scene.ts`, and optionally a new `bridge/react/scene-release-state.ts`.
- Tests: `bridge/react/use-ground-texture-test-support.ts`, new
  `bridge/react/use-framed-scene-texture-release.test.tsx`, and
  `bridge/react/use-ground-texture.test.tsx` only if the new parameter needs a fixture there.
- Docs: `docs/knowledge/decisions/ADR-0238-a-texture-cache-lives-for-one-effect-run-of-one-view.md`
  (dated note, last commit), this plan.
- Out of scope: `framed-scene-reconciler.ts`, `live-scene-root.tsx`, `live-scene-view.tsx`,
  `scene-harness-view.tsx`, the texture cache itself.

## How to verify

- `pnpm vitest run bridge/react/use-framed-scene bridge/react/use-ground-texture` (existing
  StrictMode, Activity, and dispose tests stay green).
- `pnpm typecheck && pnpm lint && pnpm format:check`.
- `pnpm green:proof --commit HEAD` from the main thread after each GREEN, per ADR-0225.
- `pnpm rgb:audit` over the branch before landing.
