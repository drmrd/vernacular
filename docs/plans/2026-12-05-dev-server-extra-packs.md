# Extra Asset Packs In The Development Server Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development
> (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking. Each cycle is one red-green-blue round: the
> `test-author` writes the failing test (RED), the `implementer` makes it pass (GREEN), and
> `/clean-code-review` plus `/refactor` close it (BLUE, with a `refactor:` commit even when empty).

**Goal:** Under `pnpm dev`, a developer names extra pack folders that sit beside the starter pack
under `public/packs`, and the library lists them and resolves their assets by reference. A
production build ignores the list.

**Architecture:** A pure function in `app/` turns the `packs` URL parameter or the
`VITE_EXTRA_PACKS` environment value into a list of safe folder names, and returns an empty list
unless the build is a development build. `app/create-asset-library-registry.ts` appends one listed
`PackSource` per name after the starter pack sources. A development-only check fetches each extra
manifest once and writes a console warning that names the pack and the first failing rule. One
change sits below `app/`: `storage/assets/fetch-pack-reader.ts` reads a manifest answer whose body
is not JSON as an empty pack, because the development server answers a missing file with an HTML
page and status 200 and a rejected read would otherwise empty the whole library list. The pack
format does not change.

**Tech Stack:** TypeScript, Vite `import.meta.env`, Vitest, Playwright (against the preview of a
production build).

**Spec:** Issue #1273 is the specification. Background: ADR-0219 (pack format 2), ADR-0229 and
`docs/specs/2026-11-21-asset-pack-distribution.md` (distribution, which stays on its own schedule
and which this plan must not pre-empt).

**ADR number:** ADR-0249 is pre-assigned to this plan. ADR-0242 to ADR-0248 are taken on `main`
or on unmerged branches, and ADR-0250 belongs to the image textures plan
(`docs/plans/2026-12-05-image-textures.md`). Check `docs/knowledge/decisions/` again before the
ADR lands.

**Issue keywords:** most commit bodies carry `Refs #1273`. The pull request body carries
`Refs #1273` once, because the issue stays open: two acceptance items map to #592 and #1151. No
line in the body names an issue with a closing verb. Check `closingIssuesReferences` on the pull
request before merge and confirm it is empty.

**Branch:** `feat/dev-server-extra-packs`, from `origin/main`.

## Global Constraints

- Layering: new code is in `app/`, plus one small change in `storage/assets/fetch-pack-reader.ts`
  (a manifest body that is not JSON reads as an empty pack, for every pack). `core/`, `session/`,
  `engine/`, `bridge/`, and `editor/` do not change. `app/` already imports `PackSource`, `createFetchPackReader`, and
  `AssetRegistry` from `storage/`.
- The gate is the build, not the address: `import.meta.env.DEV` is read in exactly one place,
  `app/development-build.ts`. A production build returns no extra names whatever the URL and the
  environment say.
- Extra packs are format 2 pack folders as ADR-0219 defines them: `manifest.json`,
  `assets/<contentHash><extension>`, and `thumbnails/<contentHash>.webp`. The plan adds no field
  and relaxes no rule.
- Asset references stay content-addressed `(scope, contentHash)`; an extra pack's scope is the
  `pack:<packId>@<version>` its manifest declares, never its folder name.
- No pack folder is committed by this work. Tests build their sample pack in memory.
- ESLint limits: functions of at most 40 lines, files of at most 300 lines, at most 3 parameters
  (use an options object), no magic numbers, complexity at most 10. `console.warn` is allowed;
  `console.log` and `console.info` are not.
- Public-file rules: text describes app behavior and the pack format only. It does not say where
  a pack comes from or how an asset was made. US English. No em-dashes. No internal shorthand.
- Do not run the whole test suite from a role agent. The main thread runs
  `pnpm green:proof --commit HEAD` (sandbox off) after each GREEN, per ADR-0225.
- No `Co-Authored-By` and no session trailer in any commit. Never `git stash`, never
  `--no-verify`.

## Review Focus

Each line names an input the issue implies and the cycle whose tests pin it.

1. A name that is not a plain folder name (`../x`, `a/b`, a full URL, a name that starts with a
   dot): it is dropped and never reaches a fetch. Cycle 1.
2. The development server answers a missing `manifest.json` with an HTML page and status 200: the
   warning says the server returned an HTML page and to check the folder name under
   `public/packs`, and the library still lists the starter pack. Cycle 3.
3. A name that equals a bundled starter pack folder: it adds no second source, so nothing is
   listed twice. Cycle 2.
4. An extra pack asset with the same content hash as a starter pack asset: the starter pack
   answers first. Cycle 2.
5. A developer leaves `?packs=` in an address and opens a production build: nothing is fetched
   from the named folder and the library is unchanged. Cycle 1 and the end-to-end test.

## File Structure

| File                                             | Responsibility                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------------ |
| `app/development-build.ts` (new)                 | `isDevelopmentBuild()`: the one read of `import.meta.env.DEV` in `app/`.       |
| `app/extra-dev-packs.ts` (new)                   | Names from the URL parameter and the environment value, behind the build gate. |
| `app/extra-pack-check.ts` (new)                  | The development-only manifest check and its console warning.                   |
| `app/extra-pack-test-support.ts` (new)           | A sample format 2 pack answered from memory for the tests.                     |
| `app/create-asset-library-registry.ts` (modify)  | Appends the extra pack sources after the starter pack sources.                 |
| `src/vite-env.d.ts` (modify)                     | Types `VITE_EXTRA_PACKS` on `ImportMetaEnv`.                                   |
| `e2e/tests/extra-packs-production-build.spec.ts` | Proves that a production build ignores the parameter.                          |
| `docs/knowledge/decisions/ADR-0249-...md` (new)  | The development-build gate rule.                                               |
| `CONTRIBUTING.md` (modify)                       | One short section on loading an extra pack during development.                 |

The image textures plan also uses `app/development-build.ts` for its interim path. Whichever
branch lands second rebases onto the first and keeps the one file with the one signature.

---

## Cycle 1: extra pack names exist only in a development build

**Files:**

- Create: `app/development-build.ts`, `app/extra-dev-packs.ts`
- Modify: `src/vite-env.d.ts`
- Test: `app/extra-dev-packs.test.ts`

**Interfaces:**

```ts
// app/development-build.ts
export function isDevelopmentBuild(): boolean // returns import.meta.env.DEV

// app/extra-dev-packs.ts
export const EXTRA_PACKS_PARAM = 'packs'
export interface ExtraPackRequest {
  developmentBuild: boolean
  /** The value of the `packs` URL parameter, or null when the address has none. */
  urlValue: string | null
  /** The value of VITE_EXTRA_PACKS, or undefined when it is not set. */
  environmentValue: string | undefined
}
export function extraPackNames(request: ExtraPackRequest): string[]
/** Reads the build flag, searchParam('packs'), and import.meta.env.VITE_EXTRA_PACKS. */
export function requestedExtraPackNames(): string[]
```

Rules that `extraPackNames` applies, in this order:

1. `developmentBuild` false: return `[]`.
2. The URL value, when it is not null, replaces the environment value. An empty URL value
   therefore switches the environment list off for that page.
3. Split on commas, trim each entry, drop empty entries.
4. Keep an entry only when it matches `/^[A-Za-z0-9][A-Za-z0-9._-]*$/` and does not contain `..`.
5. Drop repeats and keep first-seen order.

- [ ] **RED** (`test-author`): in `app/extra-dev-packs.test.ts`, describe
      `'the extra pack names of a development build'`, with these tests:
  - `'reads comma-separated folder names from the URL value'`:
    `urlValue: 'my-pack-1.0.0, other-pack-2.1.0'` gives `['my-pack-1.0.0', 'other-pack-2.1.0']`.
  - `'uses the environment value when the address has no packs parameter'`.
  - `'lets an empty URL value switch the environment list off'`: `urlValue: ''` with
    `environmentValue: 'my-pack-1.0.0'` gives `[]`.
  - `'gives no names in a production build, whatever the URL and the environment say'`.
  - `'drops empty entries and repeats'`: `'a-1.0.0,,a-1.0.0, '` gives `['a-1.0.0']`.
  - `'drops an entry that is not a plain folder name'`: each of `'../secrets'`, `'a/b'`,
    `'https://example.org/pack'`, `'.hidden'`, and `'a..b'` gives `[]`, and a valid name beside
    it is kept.
  - Commit: `test: read extra pack names only in a development build`.
- [ ] **GREEN** (`implementer`): write the two modules and add
      `interface ImportMetaEnv { readonly VITE_EXTRA_PACKS?: string }` to `src/vite-env.d.ts`.
      Commit: `feat: read extra pack names only in a development build`.
- [ ] **Proof** (main thread): `pnpm green:proof --commit HEAD`.
- [ ] **BLUE**: `/clean-code-review`, then `/refactor`.

## Cycle 2: the library lists and resolves each extra pack

**Files:**

- Modify: `app/create-asset-library-registry.ts`
- Create: `app/extra-pack-test-support.ts`
- Test: `app/create-asset-library-registry.test.ts` (move the new tests to
  `app/extra-pack-sources.test.ts` if the file would pass 300 lines)

**Interfaces:**

- Consumes: `requestedExtraPackNames()` from cycle 1.
- Produces:

```ts
// app/create-asset-library-registry.ts
/** One listed pack source per name, read from `/packs/<name>` through the given fetch. */
export function createExtraPackSources(
  names: readonly string[],
  fetchFn: typeof fetch,
): ScopedAssetSource[]
/** The starter pack sources followed by the extra pack sources. */
export function createPackSources(
  fetchFn: typeof fetch,
  extraPackNames: readonly string[],
): ScopedAssetSource[]
```

`createExtraPackSources` skips a name whose folder is a bundled starter pack folder (the last
path segment of `CURRENT_STARTER_PACK_URL` or of an entry of `PREVIOUS_STARTER_PACK_URLS`).
`createAssetLibrary` builds its registry from the user source and
`createPackSources(fetchFn, requestedExtraPackNames())`. `createHarnessAssetRegistry` keeps the
starter packs only: the scene harness never loads an extra pack.

`app/extra-pack-test-support.ts` exports `serveSampleExtraPack(folderName)`, a fetch that answers
a valid format 2 pack with one model (`dimensions` 800 x 400 x 900 mm, a thumbnail) and one
texture (`tileSize` 600 x 600 mm) from memory and passes every other request to
`servePublicFiles()`. The content hashes are the true SHA-256 digests of the sample bytes.

- [ ] **RED** (`test-author`): describe `'the extra pack sources of a development build'`:
  - `'lists the models of an extra pack after the starter pack models'`: the registry built from
    `createPackSources(fetch, ['sample-extra-1.0.0'])` lists the sample model last, with the
    scope its manifest declares.
  - `'resolves an extra pack model by reference'`: `resolve` returns the sample bytes.
  - `'describes an extra pack model at its manifest size'`: `describe` returns `dimensions`
    800 x 400 x 900.
  - `'describes an extra pack texture with its tile size'`: `describe` returns `tileSize`
    600 x 600 and the texture is not in `list()`.
  - `'reads the thumbnail of an extra pack model'`: the source's `readThumbnail` returns the
    sample thumbnail bytes.
  - `'with no extra names gives exactly the starter pack sources'`.
  - `'adds no source for a name that is a bundled starter pack folder'`.
  - `'answers a shared content hash from the starter pack first'`: the sample pack repeats a
    starter asset hash, and `resolve` reports the starter scope.
  - Commit: `test: list and resolve extra packs beside the starter pack`.
- [ ] **GREEN** (`implementer`). Commit: `feat: list and resolve extra packs beside the starter pack`.
- [ ] **Proof** (main thread): `pnpm green:proof --commit HEAD`.
- [ ] **BLUE**: `/clean-code-review`, then `/refactor`.

## Cycle 3: an extra pack that cannot load says why

**Files:**

- Create: `app/extra-pack-check.ts`
- Modify: `app/create-asset-library-registry.ts` (one call)
- Test: `app/extra-pack-check.test.ts`

**Interfaces:**

```ts
// app/extra-pack-check.ts
/** The first reason the pack under `/packs/<name>` cannot load, or undefined when it can. */
export function extraPackProblem(name: string, fetchFn: typeof fetch): Promise<string | undefined>
/** Writes one console warning per extra pack that cannot load. Never rejects. */
export function warnAboutUnloadableExtraPacks(
  names: readonly string[],
  fetchFn: typeof fetch,
): Promise<void>
```

Problems, checked in this order:

| Condition                                | Problem text                                                                                               |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| The fetch rejects                        | `manifest.json could not be fetched`                                                                       |
| The response is not ok                   | `manifest.json was not found (HTTP <status>)`                                                              |
| The content type is an HTML page         | `manifest.json was not found (the server returned an HTML page; check the folder name under public/packs)` |
| The body is not JSON                     | `manifest.json is not valid JSON`                                                                          |
| `validatePackManifest` reports any error | the first entry of its `errors`                                                                            |

The warning text is exactly `Extra pack "<name>" was not loaded: <problem>`.

`PackSource` stays as it is: it still treats an invalid manifest as an absent pack. The check is
a second read of the manifest that only a development build makes, so no production path gains a
callback or a log line. `createAssetLibrary` calls
`void warnOnceAboutUnloadableExtraPacks(names, fetchFn)`, which checks each name once per page
load and returns at once for an empty list. The check covers
the manifest rules; `pnpm pack:validate` stays the tool for the files on disk.

- [ ] **RED** (`test-author`): describe `'the check of an extra pack'`:
  - `'finds no problem in a valid format 2 pack'`.
  - `'names the first failing manifest rule'`: for a manifest without `packId`, the problem
    equals `validatePackManifest(manifest).errors[0]`.
  - `'reports a missing manifest with its HTTP status'`: a 404 gives
    `'manifest.json was not found (HTTP 404)'`.
  - `'reports a manifest that is not JSON'`: an HTML body with status 200.
  - `'reports a manifest that could not be fetched'`: the fetch rejects.
  - `'warns one time for each pack that cannot load and names the pack'`: with a spy on
    `console.warn`, the call is
    `'Extra pack "broken-pack-1.0.0" was not loaded: manifest.json was not found (HTTP 404)'`.
  - `'does not warn for a pack that loads'`.
  - Commit: `test: warn when an extra pack cannot load`.
- [ ] **GREEN** (`implementer`). Commit: `feat: warn when an extra pack cannot load`.
- [ ] **Proof** (main thread): `pnpm green:proof --commit HEAD`.
- [ ] **BLUE**: `/clean-code-review`, then `/refactor`.

## End-to-end test (one `test(e2e):` commit, outside the cycle order)

End-to-end tests run against `pnpm preview`, which serves a production build, so they can prove
only the production half of the gate.

- [ ] Create `e2e/tests/extra-packs-production-build.spec.ts` with one test,
      `'a production build ignores the packs parameter'`: register a route for
      `**/packs/sample-extra-1.0.0/**` that records each request and would answer a valid
      manifest; open `/?packs=sample-extra-1.0.0`; open the library the way
      `e2e/tests/journeys/place-furniture.spec.ts` does; expect the starter items, no item of the
      sample pack, and no recorded request. Use wait-for-condition, never a timed sleep.
      Commit: `test(e2e): prove a production build ignores the packs parameter`.

No screenshot baseline changes: with no parameter and no environment value the library is the
same as today, and the cycle 2 test `'with no extra names gives exactly the starter pack sources'`
pins that.

## Documents (`docs:` commits, last)

- [ ] `/adr` with number 0249:
      `docs/knowledge/decisions/ADR-0249-development-aids-load-only-in-a-development-build.md`.
      It records: the gate is the build flag read in `app/development-build.ts`; a URL parameter
      or environment value of a development aid has no effect in a production build; the
      `packs` parameter and `VITE_EXTRA_PACKS` are the first users and the `surfaceTextures`
      parameter of the image textures plan is the second; extra packs are a development aid and
      not a distribution route (ADR-0229 and the distribution specification keep that); a
      development-only check may read a manifest a second time so that production paths stay
      free of diagnostics. `related`: ADR-0219, ADR-0229. Run the prose through the `humanizer`
      skill.
- [ ] Add a short section to `CONTRIBUTING.md`, "Loading an extra pack during development":
      put a format 2 pack folder under `public/packs`, open
      `http://localhost:5173/?packs=<folder>` or set `VITE_EXTRA_PACKS`, read the console for a
      warning, and do not commit the folder. Humanizer pass.
- [ ] The project skill that lists configuration axes cannot be edited from a session. Tell the
      owner that `packs` and `VITE_EXTRA_PACKS` are new axes.

## How To Verify

- `pnpm vitest run app/extra-dev-packs app/create-asset-library-registry app/extra-pack-check`.
- `pnpm typecheck && pnpm lint && pnpm format:check`.
- `pnpm rgb:audit` over the branch; `/clean-code-review` and `/review` before landing.
- By hand under `pnpm dev`, with a format 2 pack folder that stays uncommitted: the pack is
  listed, and with no parameter the library is unchanged
  (acceptance 1 and 4 of the issue). A broken manifest gives the console warning.
- Acceptance 3 (place a model and see it in 3D at its manifest size) can be shown under
  `pnpm dev` only after #1151 lands. See the first open decision.
- Acceptance 5 is the cycle 1 production test plus the end-to-end test.

## Open Decisions

None of these blocks the work; each has a recommended option that the plan already follows.

1. **Acceptance 3 before #1151.** The issue says a build plus preview shows a placed model before
   #1151 lands. A preview serves a production build, and this plan makes a production build
   ignore the list, so that route cannot show an extra pack. Options: (a) keep the strict gate
   and show acceptance 3 under `pnpm dev` after #1151 (recommended; land #1151 first or in the
   same batch); (b) add a second, explicit build-time switch that lets a local production build
   list extra packs, which weakens "off in production builds".
2. **An ignore rule for pack folders.** Decided: option (a) landed. A `.gitignore` rule
   (`.gitignore:61-63`) ignores every folder under `public/packs` except the starter pack
   folders. A folder left there is still copied into the output of a local build, though that
   build never lists it, and it can no longer be committed by mistake.
3. **URL parameter and environment value together.** Options: (a) the URL parameter, when
   present, replaces the environment value, so `?packs=` with no value turns the list off for
   one page (recommended and planned); (b) the two lists are joined.
