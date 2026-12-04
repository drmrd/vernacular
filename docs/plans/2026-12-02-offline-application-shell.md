# Offline application shell: implementation plan

> **For agentic workers:** run every cycle from the main thread with the role-separated agents of
> this repository: `/test-first`, `/implement`, `/clean-code-review`, `/refactor`. A background
> agent cannot dispatch them. The test-author never sees implementation files and the implementer
> never sees test files, so the Interfaces block of each cycle is the only contract between them:
> pass it to both, word for word, with the Shared types section. Tick the checkboxes as the work
> lands.

**Goal:** after one online visit, the application opens with no network at any project address
(issue #719). The service worker keeps the shell document, the built scripts and styles, the
icons, the manifest and thumbnails of each bundled pack, and the models and textures of the
newest pack version, in one cache per build.

**Decision record:** ADR-0242
(`docs/knowledge/decisions/ADR-0242-the-service-worker-serves-the-shell-from-a-build-hash-precache.md`).
Read it first. This plan does not repeat its reasons. ADR-0242 is `proposed`. It records three
owner rulings of 2 December 2026 and two of 4 December 2026. The owner answered question 1 on
4 December 2026: the document comes from the network first. Cycle 2 onward may start. Cycles 10
and 12 follow that answer.

**Architecture:** a Node step under `scripts/build/` lists the files of `dist/`, hashes them, and
writes the list into the built `dist/service-worker.js`. Pure functions under
`storage/service-worker/` fill the cache at install and answer requests, over an injected worker
scope. `src/service-worker.ts` holds the placeholder and one call.

**Tech stack:** TypeScript 5 for the worker modules, Node 22 ESM (`.mjs` with JSDoc types, Node
built-ins only) for the build step, Vitest for unit tests, Playwright 1.60.0 for the two
end-to-end specs. No new dependency.

## Global constraints

- Work only in `/Users/dan/workspace/vernacular.wt/offline-shell`, branch
  `feat/offline-application-shell`. Never use `git stash` in any form.
- Conventional Commits; subjects at most 100 characters. Author
  `Dan Moore <9156191+drmrd@users.noreply.github.com>`. No `Co-Authored-By:` and no AI-session
  trailer in any commit, even when the session harness asks for one.
- US English. No em-dash characters in new text. No milestone codes. No third-party product
  names, including in test data (use `foreign-cache`, not the name of a caching library).
- Red-green-blue: one behavior per cycle. RED is `test:` and changes only test files. GREEN is
  `feat:` or `fix:` and touches no test file. BLUE is a `refactor:` commit or the empty marker
  `git commit --allow-empty -m "refactor: mark the <name> cycle blue"`. Tasks marked "no RED" use
  exempt types (`build:`, `test(e2e):`, `docs:`).
- After each GREEN commit the main thread runs `pnpm green:proof --commit HEAD` (sandbox off) in
  the background while `/clean-code-review` runs, and reads the summary before `/refactor`.
- Every cycle here touches `storage/` or build input and output, so the clean-code review runs
  on `opus` at high effort. The test-author, implementer, and refactorer run on `sonnet` at
  medium effort.
- Size limits from `eslint.config.js`: functions at most 40 lines, files at most 300 lines, at
  most 3 parameters (pass a dependencies object), no magic numbers, no flag arguments. The `.mjs`
  files meet them by hand.
- Layer rules: the worker modules live in `storage/service-worker/`. Only `src/service-worker.ts`
  imports them, by direct path. `storage/index.ts` does not export them, and they import nothing
  outside `storage/service-worker/`. A module shared with the application bundle would make the
  build split a chunk out of the worker (ADR-0023), and the stamp step of cycle 4 turns that into
  a build failure.
- Worker globals stay in `src/service-worker.ts`, behind the local scope interface. No
  `webworker` TypeScript lib.

## File structure

| File                                             | Role                                                         |
| ------------------------------------------------ | ------------------------------------------------------------ |
| `scripts/build/precache-list.mjs`                | Which files of `dist/` are listed, and the build hash        |
| `scripts/build/stamp-service-worker.mjs`         | Writes the list into the built worker; the command line step |
| `storage/service-worker/precache-manifest.ts`    | Reads the list inside the worker                             |
| `storage/service-worker/shell-cache.ts` (exists) | Cache name and stale cache cleanup                           |
| `storage/service-worker/precache-shell.ts`       | Fills the cache at install                                   |
| `storage/service-worker/shell-request.ts`        | Sorts a request into a class                                 |
| `storage/service-worker/answer-shell-request.ts` | Answers a document or a precached file                       |
| `storage/service-worker/shell-worker.ts`         | Connects install, activate, and fetch to the above           |
| `src/service-worker.ts` (exists)                 | The placeholder and one call                                 |
| `scripts/serve-static.mjs` (exists)              | Gains a directory index for the end-to-end specs             |
| `e2e/tests/offline-shell.spec.ts`                | The application opens with the server stopped                |
| `e2e/tests/offline-shell-update.spec.ts`         | A new build takes over at the next start                     |

Each test file sits beside its module (`<name>.test.ts` or `<name>.test.mjs`).

## Shared types (every cycle uses these names)

```ts
// storage/service-worker/precache-manifest.ts
export interface PrecacheEntry {
  readonly url: string // a path that starts with '/', no query
  readonly sha256: string // 64 lowercase hexadecimal characters
}
export interface PrecacheManifest {
  readonly buildHash: string // 16 lowercase hexadecimal characters
  readonly entries: readonly PrecacheEntry[]
}

// storage/service-worker/shell-cache.ts
export interface CacheStorageLike {
  keys(): Promise<string[]>
  delete(cacheName: string): Promise<boolean>
}
export interface ShellCacheLike {
  match(url: string): Promise<Response | undefined>
  put(url: string, response: Response): Promise<void>
}
export interface ShellCacheStorageLike extends CacheStorageLike {
  open(cacheName: string): Promise<ShellCacheLike>
}

// storage/service-worker/shell-request.ts
export type ShellRequestClass = 'document' | 'precached' | 'not-handled'
export interface ShellRequestFacts {
  readonly method: string
  readonly mode: string // Request.mode; 'navigate' for a navigation
  readonly url: string // absolute
}
```

The build step writes the same `PrecacheManifest` shape as JSON. The placeholder is the string
literal `'__VERNACULAR_PRECACHE_MANIFEST__'`. It appears once, in `src/service-worker.ts`, and no
other source file may contain it.

Tests use the `Response` of Node 22. If the unit environment hides it, the test file starts with
`// @vitest-environment node`.

---

### Task 1: block service workers in the end-to-end suite (no RED)

This lands first. Once cycle 12 is in, a worker that answers `/assets/` from its cache would hide
those requests from the `page.route` calls in the scene specs.

- [ ] In `playwright.config.ts`, add `serviceWorkers: 'block'` to the shared `use` block.
- [ ] In `e2e/tests/service-worker.spec.ts`, add `test.use({ serviceWorkers: 'allow' })`.
- [ ] Run `pnpm build && pnpm e2e` (sandbox off). The suite passes, and the worker spec still
      registers a worker on Chromium.
- [ ] Commit `test(e2e): block service workers outside the worker specs`.

### Cycle 2: which built files the worker keeps

**Files:** create `scripts/build/precache-list.mjs`; test `scripts/build/precache-list.test.mjs`.

**Interfaces:** `precacheAddresses(distPaths: readonly string[]): { path: string, url: string }[]`.
Input is every file of `dist/` as a relative path with forward slashes. Output is sorted by `url`.
Listed: `index.html` as `/`; every path under `assets/`; `favicon.svg`, `favicon.ico`,
`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `manifest.webmanifest`;
`packs/<pack>/manifest.json`; `packs/<pack>/thumbnails/<file>`; `packs/<pack>/assets/<file>` for
the newest version of each pack only. A pack folder is `<name>-<major>.<minor>.<patch>`, and the
newest version of a name is the highest, compared number by number (1.10.0 is above 1.9.0).
Nothing else. Throws `Error('dist has no index.html')` when `index.html` is absent.

- [ ] **Step 1: Write the failing tests**

```js
it('lists the shell document at the root address') // index.html -> { path: 'index.html', url: '/' }
it('lists every file under assets, including chunks that load on demand')
it('lists the icons and the web manifest')
it('lists the manifest and the thumbnails of every bundled pack version')
it('lists the models and textures of the newest version of a pack') // p-1.1.1 beside p-1.1.0 and p-1.0.0
it('leaves out the models and textures of an older pack version')
it('compares pack versions number by number') // p-1.10.0 is newer than p-1.9.0
it('picks the newest version of each pack name on its own') // p-2.0.0 and q-1.0.0 are both listed
it('leaves out the worker script, the mock worker, and pack license files')
it('leaves out a file that no rule names') // robots.txt -> not listed
it('sorts the list by address')
it('fails when the build has no shell document')
```

- [ ] **Steps 2 to 5:** FAIL (module missing); implement; PASS; commits
      `test: pin which built files the service worker keeps`,
      `feat: list the built files the service worker keeps`, then BLUE.

### Cycle 3: the build hash

**Files:** modify `scripts/build/precache-list.mjs` and its test.

**Interfaces:** `precacheManifest(files: readonly { url: string, bytes: Uint8Array }[]):
PrecacheManifest`. Each entry gets the SHA-256 of its bytes. `buildHash` is the first 16
hexadecimal characters of the SHA-256 of the lines `<url> <sha256>`, sorted by `url` and joined
with `\n`. Uses `node:crypto`.

- [ ] **Step 1: Write the failing tests**

```js
it('gives each entry the SHA-256 of its bytes') // 'abc' -> ba7816bf...15ad
it('gives the same build hash for the same files in any order')
it('changes the build hash when one byte of one file changes')
it('changes the build hash when a file is added')
it('makes a build hash of 16 lowercase hexadecimal characters')
```

- [ ] **Steps 2 to 5:** FAIL, implement, PASS; commits
      `test: pin how the build hash follows the listed files`,
      `feat: hash the listed files into a build hash`, then BLUE.

### Cycle 4: write the list into the built worker

**Files:** create `scripts/build/stamp-service-worker.mjs`; test
`scripts/build/stamp-service-worker.test.mjs`.

**Interfaces:** `stampWorkerSource(source: string, manifest: PrecacheManifest): string`. It
replaces the placeholder together with its quotes (single, double, or backtick) by
`JSON.stringify(JSON.stringify(manifest))`, so the result is a valid string literal whatever the
bundler chose. Throws when the quoted placeholder occurs zero times or more than once
(`'expected the precache placeholder once, found <n>'`), and when the source has a static or
dynamic `import` (`'the service worker must be one file with no imports'`).

- [ ] **Step 1: Write the failing tests**

```js
it('replaces the placeholder with the list as a string literal') // evaluating the literal and parsing it gives the manifest back
it('replaces the placeholder whichever quotes the bundler used')
it('fails when the worker has no placeholder')
it('fails when the worker has the placeholder twice')
it('fails when the worker imports another file')
it('fails when the worker imports another file on demand') // import('./chunk.js')
```

- [ ] **Steps 2 to 5:** FAIL, implement, PASS; commits
      `test: pin how the precache list is written into the built worker`,
      `feat: write the precache list into the built worker`, then BLUE.

### Cycle 5: stamp a build folder from the command line

**Files:** modify `scripts/build/stamp-service-worker.mjs` and its test.

**Interfaces:** `stampDist(distDir: string): Promise<PrecacheManifest>`. It walks `distDir`,
applies `precacheAddresses`, reads the listed files, builds the manifest, and rewrites
`<distDir>/service-worker.js` through `stampWorkerSource`. Run directly
(`node scripts/build/stamp-service-worker.mjs dist`) it prints one line with the build hash and
the entry count, and exits 1 with the error message on failure. Tests build a small `dist` in a
folder under `os.tmpdir()` and remove it afterward.

- [ ] **Step 1: Write the failing tests**

```js
it('stamps the worker of a build folder with the files that folder holds')
it('lists a file in a nested assets folder with forward slashes')
it('fails and leaves the worker unchanged when the folder has no shell document')
it('fails when the folder has no worker script')
```

- [ ] **Steps 2 to 5:** FAIL, implement, PASS; commits
      `test: pin the stamp step on a build folder`, `feat: stamp a build folder`, then BLUE.

`package.json` does not change yet. The built worker has no placeholder until cycle 12, so the
step would fail the build if it ran now.

### Cycle 6: read the list inside the worker

**Files:** create `storage/service-worker/precache-manifest.ts`; test
`storage/service-worker/precache-manifest.test.ts`.

**Interfaces:** `readPrecacheManifest(text: string): PrecacheManifest | null`. Returns the
manifest when `text` is JSON of the shared shape. Returns `null` for anything else, including the
unstamped placeholder. It never throws. It does not compare `text` with the placeholder, so the
placeholder stays in one source file.

- [ ] **Step 1: Write the failing tests**

```ts
it('reads a stamped list')
it('reads nothing from the unstamped placeholder') // '__VERNACULAR_PRECACHE_MANIFEST__' -> null
it('reads nothing from text that is not JSON')
it('reads nothing when the build hash is missing or is not 16 hexadecimal characters')
it('reads nothing when an entry has no address or an address that does not start with a slash')
it('reads nothing when an entry hash is not 64 hexadecimal characters')
```

- [ ] **Steps 2 to 5:** FAIL, implement, PASS; commits
      `test: pin how the worker reads its precache list`,
      `feat: read the precache list in the worker`, then BLUE.

### Cycle 7: name the cache by the build hash

**Files:** modify `storage/service-worker/shell-cache.ts`, `storage/service-worker/shell-cache.test.ts`,
and the one call site in `src/service-worker.ts`.

**Interfaces:** `shellCacheName(buildHash: string): string` returns
`vernacular-shell-<buildHash>`. `staleShellCacheNames(existingNames, current)` and
`purgeStaleShellCaches(caches: CacheStorageLike, current: string)` take the current name with no
default. `SHELL_CACHE_VERSION` is removed. To keep the type check green, the GREEN commit also
changes the `activate` listener in `src/service-worker.ts`: it reads the manifest from the
placeholder constant and purges only when the manifest is not `null`. Cycle 12 replaces that
listener.

- [ ] **Step 1: Rewrite the existing tests** (this cycle retrofits `shell-cache.test.ts`)

```ts
it('names the cache by the build hash under the shell prefix') // '0123456789abcdef' -> 'vernacular-shell-0123456789abcdef'
it('selects shell caches other than the current one and ignores foreign caches')
it('deletes every stale shell cache and returns their names')
it('deletes a shell cache named by the old numbered scheme') // 'vernacular-shell-v1' is stale
```

- [ ] **Steps 2 to 5:** FAIL, implement, PASS, with `pnpm typecheck` green; commits
      `test: expect the shell cache to be named by the build hash`,
      `feat: name the shell cache by the build hash`, then BLUE.

### Cycle 8: fill the cache at install

**Files:** create `storage/service-worker/precache-shell.ts`; test
`storage/service-worker/precache-shell.test.ts`.

**Interfaces:**

```ts
export interface PrecacheShellDeps {
  readonly caches: ShellCacheStorageLike
  readonly fetchFn: (url: string, init: { cache: RequestCache }) => Promise<Response>
  readonly sha256Hex: (bytes: ArrayBuffer) => Promise<string>
}
export function precacheShell(deps: PrecacheShellDeps, manifest: PrecacheManifest): Promise<void>
```

It opens `shellCacheName(manifest.buildHash)` and fetches every entry: `cache: 'default'` for an
address under `/assets/`, `cache: 'no-cache'` for every other one. It stores an entry only when
the status is 200 and the bytes hash to `entry.sha256`. The stored `Response` is built from the
bytes with the original `Content-Type`, so it carries no redirect flag. On the first failure it
deletes the cache and rejects with an `Error` that names the address.

- [ ] **Step 1: Write the failing tests**

```ts
it('stores every listed file in the cache of its build')
it('asks the server again for the document and lets the browser cache supply hashed assets')
it('keeps the content type of each stored file')
it('rejects and deletes the cache when a file answers with an error status')
it('rejects and deletes the cache when a fetch fails')
it('rejects and deletes the cache when the bytes do not match the listed hash')
it('leaves the cache of another build alone when it fails')
```

- [ ] **Steps 2 to 5:** FAIL, implement, PASS; commits
      `test: pin how the install fills the shell cache`,
      `feat: fill the shell cache at install`, then BLUE.

### Cycle 9: sort a request into a class

**Files:** create `storage/service-worker/shell-request.ts`; test
`storage/service-worker/shell-request.test.ts`.

**Interfaces:**

```ts
export interface ShellRequestContext {
  readonly origin: string
  readonly manifest: PrecacheManifest
}
export function classifyShellRequest(
  request: ShellRequestFacts,
  context: ShellRequestContext,
): ShellRequestClass
export function precachePath(url: string): string // the path without query or fragment
```

`'document'`: method `GET`, mode `navigate`, same origin, path `/` or `/index.html`, any query.
`'precached'`: method `GET`, same origin, path equal to an entry address other than `/`, any
query, any mode. Everything else is `'not-handled'`.

- [ ] **Step 1: Write the failing tests**

```ts
it('treats a navigation to the root as the document')
it('treats a navigation to the root with a query as the document') // /?e2e
it('treats a navigation to /index.html as the document')
it('treats a request for a listed file as precached, with or without a query')
it('does not handle a navigation to another path')
it('does not handle a model of an older pack version') // /packs/p-1.0.0/assets/ab.glb is not in the list
it('does not handle a request to another origin')
it('does not handle a method other than GET')
it('does not handle a script fetch of the root address') // mode 'cors', path '/'
```

- [ ] **Steps 2 to 5:** FAIL, implement, PASS; commits
      `test: pin which requests the worker answers`,
      `feat: sort a request into a shell class`, then BLUE.

### Cycle 10: answer the document from the network first

**Files:** create `storage/service-worker/answer-shell-request.ts`; test
`storage/service-worker/answer-shell-document.test.ts`.

**Interfaces:**

```ts
export const SHELL_DOCUMENT_TIMEOUT_MS = 3000
export interface AnswerShellDeps {
  readonly caches: ShellCacheStorageLike
  readonly fetchFn: (request: Request) => Promise<Response>
  readonly cacheName: string // the cache of this worker's build
}
export function answerShellDocument(deps: AnswerShellDeps, request: Request): Promise<Response>
```

It returns the network response when it arrives within the limit with a status below 500. When
the fetch rejects, the status is 500 or higher, or the limit passes, it returns the entry `/`
from `deps.cacheName`. When that cache has no `/`, it returns the network result (or rejects with
the network error). It never writes to a cache. Tests use Vitest fake timers.

- [ ] **Step 1: Write the failing tests**

```ts
it('answers with the network document when the network is quick')
it('answers with the cached document when the fetch fails')
it('answers with the cached document when the server answers 503')
it('answers with the cached document when the network takes longer than 3 seconds')
it('passes a 404 from the network through')
it('does not look in the cache of another build')
it('fails as the network failed when the cache has no document')
it('never writes to the cache')
```

- [ ] **Steps 2 to 5:** FAIL, implement, PASS; commits
      `test: pin the network-first answer for the shell document`,
      `feat: answer the shell document from the network first`, then BLUE.

### Cycle 11: answer a precached file from the cache first

**Files:** modify `storage/service-worker/answer-shell-request.ts`; test
`storage/service-worker/answer-precached-file.test.ts`.

**Interfaces:** `answerPrecachedFile(deps: AnswerShellDeps, request: Request): Promise<Response>`.
It looks up `precachePath(request.url)` in `deps.cacheName`, then in every other cache whose name
starts with `SHELL_CACHE_PREFIX`, and falls back to `deps.fetchFn(request)`. It never writes to a
cache.

- [ ] **Step 1: Write the failing tests**

```ts
it('answers from the cache of its build without a fetch')
it('ignores the query when it looks a file up')
it('answers from the cache of another build when its own cache lacks the file')
it('does not look in a cache that is not a shell cache')
it('goes to the network when no shell cache has the file')
it('never writes to the cache')
```

- [ ] **Steps 2 to 5:** FAIL, implement, PASS; commits
      `test: pin the cache-first answer for precached files`,
      `feat: answer precached files from the cache first`, then BLUE.

### Cycle 12: connect the worker events

**Files:** create `storage/service-worker/shell-worker.ts`; test
`storage/service-worker/shell-worker.test.ts`; rewrite `src/service-worker.ts`.

**Interfaces:**

```ts
export interface ExtendableEventLike {
  waitUntil(promise: Promise<unknown>): void
}
export interface FetchEventLike {
  readonly request: Request
  respondWith(response: Promise<Response>): void
}
export interface ShellWorkerScope {
  addEventListener(
    type: 'install' | 'activate',
    listener: (event: ExtendableEventLike) => void,
  ): void
  addEventListener(type: 'fetch', listener: (event: FetchEventLike) => void): void
  readonly location: { readonly origin: string }
  readonly caches: ShellCacheStorageLike
  readonly clients: { claim(): Promise<void> }
  readonly crypto: {
    readonly subtle: { digest(algorithm: string, data: ArrayBuffer): Promise<ArrayBuffer> }
  }
  fetch(input: Request | string, init?: RequestInit): Promise<Response>
}
export function startShellWorker(scope: ShellWorkerScope, manifestText: string): void
```

With a readable manifest it adds three listeners. `install` waits for `precacheShell`. `activate`
waits for `purgeStaleShellCaches` and then `clients.claim()`. `fetch` calls `respondWith` for the
`'document'` and `'precached'` classes and returns without calling it for `'not-handled'`. The
scope has no `skipWaiting` member, so the worker cannot call it. With an unreadable manifest it
adds no listener. `src/service-worker.ts` becomes the placeholder constant and
`startShellWorker(self as unknown as ShellWorkerScope, PRECACHE_MANIFEST_TEXT)`.

- [ ] **Step 1: Write the failing tests**

```ts
it('adds no listener when the list was never stamped')
it('fills the cache of its build during install')
it('fails the install when a file cannot be stored')
it('deletes the caches of other builds and claims open pages during activate')
it('answers a navigation to the root')
it('answers a request for a listed file')
it('leaves a request it does not handle to the browser') // respondWith is not called
it('hashes with the SHA-256 of the scope') // digest called with 'SHA-256'
```

- [ ] **Steps 2 to 5:** FAIL, implement, PASS, with
      `tests/architecture/storage-globals-forms.test.ts` green; commits
      `test: pin how the worker connects install, activate, and fetch`,
      `feat: serve the application shell offline from the service worker`, then BLUE.
- [ ] **Step 6 (no RED):** change the `build` script in `package.json` to
      `tsc -b && vite build && node scripts/build/stamp-service-worker.mjs dist`. `pnpm build`
      passes and prints the build hash. Check `dist/service-worker.js`: no `import`, no
      placeholder, one JSON list. Commit `build: stamp the service worker after the bundle`.

### Cycle 13: the static server answers a folder with its index

The end-to-end specs serve `dist/` with `createStaticServer`, which answers 404 for `/` today.

**Files:** modify `scripts/serve-static.mjs`; test `scripts/serve-static.test.ts`.

**Interfaces:** a request whose path ends in `/` answers with the `index.html` of that folder.
Add content types for `.svg` (`image/svg+xml`), `.webp` (`image/webp`), `.ico` (`image/x-icon`),
and `.webmanifest` (`application/manifest+json`).

- [ ] **Step 1: Write the failing tests**

```ts
it('serves index.html for the root address')
it('serves index.html for the root address with a query')
it('serves an svg, a webp, an icon, and a web manifest with their content types')
```

- [ ] **Steps 2 to 5:** FAIL, implement, PASS; the story visual job still serves its build
      (`pnpm exec playwright test -c playwright.stories.config.ts --list` resolves); commits
      `test: expect the static server to answer a folder with its index`,
      `feat: answer a folder request with its index in the static server`, then BLUE.

### Task 14: the offline end-to-end spec (no RED)

**Files:** create `e2e/tests/offline-shell.spec.ts` and a helper
`e2e/tests/offline-shell-server.ts` (start a server on `localhost` port 0 from a folder, return
the origin and a `stop()` that calls `closeAllConnections()` and `close()`; `restart(folder)` on
the same port for Task 15).

- [ ] The spec uses `test.use({ serviceWorkers: 'allow' })` and absolute addresses on the helper's
      origin. Steps: open `/`, wait for the plan canvas, wait for `navigator.serviceWorker.ready`,
      stop the server. Then the five checks below, each a `test.step`.
- [ ] Check: a reload shows the plan canvas.
- [ ] Check: a new page at `/#/projects` shows `main[aria-label="Projects"]`.
- [ ] Check: `fetch` from the page succeeds for every file under `dist/assets/`, for each
      `packs/<pack>/manifest.json`, and for every file under the `assets/` folder of the newest
      pack version. The spec finds the pack folders by listing `dist/packs/`; it names no version.
- [ ] Check: `fetch` of one file under the `assets/` folder of an older pack version rejects.
- [ ] Check: `caches.keys()` has one name with the shell prefix, and none of its keys is under
      the `assets/` folder of an older pack version.
- [ ] Run it in the `chromium`, `firefox`, and `webkit` projects (sandbox off), three times each.
      If a browser fails for a reason in the test harness and not in the worker, stop and bring
      the evidence to the main thread. Do not add a skip on your own.
- [ ] Commit `test(e2e): open the application with the server stopped`.

### Task 15: the takeover end-to-end spec (no RED)

**Files:** create `e2e/tests/offline-shell-update.spec.ts`.

- [ ] Chromium only (`test.skip` with the reason from ADR-0242). `beforeAll` copies `dist/` to a
      folder under `os.tmpdir()`, adds `<meta name="offline-shell-marker" content="second">` to
      its `index.html`, and calls `stampDist` on it. `afterAll` removes it.
- [ ] Steps: open the first build and wait for `ready`; restart the server from the second
      folder; reload; expect the marker, `registration.waiting` not null (poll), and two shell
      caches. Close every page of the context, open a new page, expect one shell cache (poll).
      Stop the server, reload, expect the marker and the plan canvas.
- [ ] Run it ten times (`--repeat-each 10`, sandbox off) to rule out a timing flake.
- [ ] Commit `test(e2e): expect a new build to take over at the next start`.

### Cycle 16: the CI path rules know the worker and the build step

**Files:** modify `scripts/ci/decide.mjs`; test `scripts/ci/decide.test.mjs`.

**Interfaces:** `storage/service-worker/` and `scripts/build/` join the paths that turn the
end-to-end job on. The rest of `storage/` stays as ADR-0171 left it.

- [ ] **Step 1: Write the failing tests**

```js
it('on a PR, runs e2e for a change to the service worker modules')
it('on a PR, runs e2e for a change to the build stamp step')
it('on a PR, does not run e2e for a change elsewhere in storage') // pins today's behavior
```

- [ ] **Steps 2 to 5:** FAIL, implement, PASS; commits
      `test: require the end-to-end job for the worker modules and the stamp step`,
      `fix: run the end-to-end job when the worker modules or the stamp step change`, then BLUE.

### Task 17: documents (no RED)

- [ ] Design specification: sections 4.10 and 5.9 say what the cache holds, including the models
      and textures of the newest pack version until the shared asset store exists; section 11 drops the two service worker items and points to
      ADR-0242.
- [ ] `docs/specs/2026-11-15-session-layer-and-document-identity.md` section 3: replace "does not
      cache the shell yet" with the present behavior.
- [ ] ADR-0023: add a status note that ADR-0242 amends the `skipWaiting` call and the cache
      version. Update its `updated` date and `related` list.
- [ ] ADR-0242: `status: current`, Status text in the past tense, open questions replaced by the
      owner's answers.
- [ ] `ARCHITECTURE.md` and the comment at the top of `src/service-worker.ts`, if either still
      describes a scaffold.
- [ ] Pass the changed prose through the `humanizer` skill. Run `pnpm knowledge:index` and
      `pnpm format:check`.
- [ ] Commit `docs: record the offline application shell`.

The project skills under `.claude/skills/` that describe the worker as a scaffold are not writable
from a session. List the stale lines in the pull request description for the owner.

### Task 18: verify the branch

- [ ] `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm build`.
- [ ] `pnpm e2e` (sandbox off), all projects. Read the log for "flaky".
- [ ] `pnpm rgb:audit` and `pnpm green:proof` over the branch range.
- [ ] By hand, in a browser with the preview server: load once, stop the server, reload at
      `/#/projects`.
- [ ] `/clean-code-review` and `/review` before the landing.

## Follow-up (do not build here; the main thread files the issues)

- Serve the interface fonts from the application's own origin so they work offline (ADR-0242,
  owner ruling 3). The owner asked for this issue.
- Tell the user to go online and reload when an offline build refuses a plan that a newer build
  saved (ADR-0242, the version skew section; belongs with #848).
- Copy unchanged entries from the previous shell cache at install, to spare the download.
