---
slug: decisions/ADR-0242-the-service-worker-serves-the-shell-from-a-build-hash-precache
title: 'ADR-0242: The service worker serves the shell from a precache named by a build hash'
type: decision
tags: [storage, service-worker, offline, caching, build, e2e]
related:
  [
    decisions/ADR-0330-how-the-3d-camera-zooms-near-its-pivot-which-key-press-a-walk-takes-and-what-a-file-or-folder-reports,
    decisions/ADR-0023-service-worker-scaffold,
    decisions/ADR-0188-project-id-address-and-index-record,
    decisions/ADR-0229-one-library-over-a-shared-hash-addressed-asset-store,
    decisions/ADR-0003-storage-provider-pattern,
    decisions/ADR-0171-live-view-ci-render-lane,
    decisions/ADR-0214-a-save-keeps-a-newer-stored-file-and-writes-beside-it,
    decisions/ADR-0178-schema-version-and-revision,
  ]
sourceFiles:
  [
    src/service-worker.ts,
    src/main.tsx,
    storage/service-worker/shell-cache.ts,
    storage/service-worker/register-service-worker.ts,
    storage/service-worker/precache-manifest.ts,
    storage/service-worker/precache-shell.ts,
    storage/service-worker/shell-request.ts,
    storage/service-worker/answer-shell-request.ts,
    storage/service-worker/shell-worker.ts,
    scripts/build/precache-list.mjs,
    scripts/build/stamp-service-worker.mjs,
    vite.config.ts,
    playwright.config.ts,
    scripts/serve-static.mjs,
    e2e/tests/service-worker.spec.ts,
    e2e/tests/offline-shell.spec.ts,
    e2e/tests/offline-shell-update.spec.ts,
    docs/plans/2026-12-02-offline-application-shell.md,
  ]
status: current
updated: 2026-12-26
---

# ADR-0242: The service worker serves the shell from a precache named by a build hash

## Status

Accepted and built (issue #719). The steps are in `docs/plans/2026-12-02-offline-application-shell.md`.
The record settled the two service worker items that section 11 of the design specification had
left open: the caching strategy and the versioning approach. It amends ADR-0023 in two places. The
worker no longer calls `skipWaiting` when it installs, and the hand-bumped `SHELL_CACHE_VERSION`
gave way to a build hash. The edits to sections 4.10, 5.9, and 11 of the design specification, and
to section 3 of `docs/specs/2026-11-15-session-layer-and-document-identity.md`, landed with the
code and rest on this record. The owner ruled on three points on 2 December 2026 and on the last
two open choices on 4 December 2026 ("Owner rulings").

## Context

The design specification says the service worker caches the application shell, the bundled
registries, and the manifest and thumbnails of the starter pack, so the application works offline
after the first run (sections 4.10 and 5.9). Project data and custom assets stay out of that
cache. ADR-0023 built the lifecycle and the build wiring and stopped there: the worker has no
`fetch` listener and holds nothing.

A project's address is a URL fragment (ADR-0188), so every address asks the server for the same
document. An offline shell is therefore enough to open any project the browser already stores.

The facts below come from `main` at `1539b491`.

- `vite.config.ts` has two build inputs. `index.html` produces `dist/index.html` and hash-named
  files under `dist/assets/`. `src/service-worker.ts` produces `dist/service-worker.js` at a fixed
  path with no hash. Vite copies `public/` to the root of `dist/` unchanged.
- The build has chunks that load on demand: the renderer (`engine/renderer/create-renderer.ts`),
  the sky (`engine/lighting/sky-environment.ts`), and ambient occlusion
  (`engine/postprocessing/ambient-occlusion.ts`). A session that never opens the 3D view never
  fetches them, so a cache filled only by what the page happened to request would miss them.
- The bundled registries are TypeScript modules under `core/registries/`. They compile into the
  application script and have no address of their own.
- The starter pack is three versioned folders under `public/packs/`. At start the application
  fetches the `manifest.json` of each (`app/create-asset-library-registry.ts`). Thumbnails,
  models, and textures are fetched when they are needed.
- `index.html` links a stylesheet on a third-party font host. It is the only request to another
  origin.
- The worker is registered as a module, in production builds only. A probe on 2 December 2026
  registered the built worker both as a module and as a classic script in the Chromium 148,
  Firefox 150, and WebKit 26.4 builds that Playwright 1.60.0 installs. All six registrations
  reached an active worker.
- The end-to-end suite runs against the production build, so the worker registers in every test
  today. `e2e/tests/scene-live-view-startup.spec.ts` delays and aborts the renderer chunk with
  `page.route`. Playwright's page routing does not see a request that a service worker answers.

The project adds no runtime dependency for this (the 30-day cooldown and the exact pins make a
dependency costly, and ADR-0023 wants the worker to be one file with no imports). The worker is
written by hand.

## Decision

### The precache list comes from the build

A build step reads `dist/` after Vite has written it and lists the files the worker keeps. The
list is an allowlist, so a file added to `public/` later is not cached until someone adds it here.

| Files in `dist/`                                                                                             | Address in the list |
| ------------------------------------------------------------------------------------------------------------ | ------------------- |
| `index.html`                                                                                                 | `/`                 |
| everything under `assets/`                                                                                   | `/assets/<file>`    |
| `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `manifest.webmanifest` | `/<file>`           |
| `packs/<pack>/manifest.json` and `packs/<pack>/thumbnails/*`, for every bundled pack version                 | the same path       |
| `packs/<pack>/assets/*`, for the newest version of each bundled pack                                         | the same path       |

A pack folder is named `<name>-<version>`. The newest version of a pack is the folder with the
highest version number under that name, compared number by number. Today that is
`vernacular-starter-1.1.1`, the version the library lists, and its models and textures come to
about 0.8 MB.

The registries need no row because they are inside the application script. The shell document is
listed as `/`, not `/index.html`, because some static hosts redirect one to the other and a
redirected response cannot answer a navigation.

Each entry carries the SHA-256 of the file's bytes. The build hash is the first 16 hexadecimal
characters of the SHA-256 of the sorted `<address> <sha256>` lines. Two builds with the same files
get the same hash, and a change to any listed file changes it.

The step is a Node script, `scripts/build/stamp-service-worker.mjs`, and `pnpm build` runs it
after `vite build`. It writes the list into `dist/service-worker.js` in place of a placeholder
token that `src/service-worker.ts` holds as a string. The browser finds a new version by comparing
the bytes of the worker script, so the list has to live in that file: a list in a separate file
could change without the browser noticing. The script fails the build when the token does not
occur exactly once, when `dist/index.html` is missing, or when the built worker imports another
chunk.

A worker that was never stamped (someone ran `vite build` alone) reads the token as an empty
list. It caches nothing and answers no request.

### One cache per build

The cache name is `vernacular-shell-<build hash>`. `SHELL_CACHE_VERSION` goes away, and
`shellCacheName` takes the build hash.

On `install` the worker opens the cache for its build and fetches every entry. Files under
`/assets/` may come from the browser's HTTP cache, since their names change with their content and
the page has usually just downloaded them. Every other entry is revalidated with the server
(`cache: 'no-cache'`). The worker stores a response only when its status is 200 and its bytes hash
to the value in the list. If one entry fails, the install fails, the worker deletes the half-filled
cache, and the browser tries again at its next update check. A cache therefore holds a whole build
or does not exist.

The hash check covers a deploy that lands in the middle of an install. Without it, the worker of
the old build could store the new build's document beside the old build's scripts.

After install, nothing writes to the cache. The `fetch` listener only reads.

### Which requests the worker answers

The worker answers same-origin `GET` requests in two classes and leaves every other request to
the browser, as if no worker were registered. It matches on the path and ignores the query string.

| Request                                                          | Answer                                                                                              |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| A navigation to `/` or `/index.html`                             | The network. The cached `/` when the network fails, takes over 3 seconds, or returns 500 or higher. |
| A file in the precache list                                      | The cache. The network when no shell cache has it.                                                  |
| Anything else: other paths, other origins, methods besides `GET` | Not answered by the worker.                                                                         |

The document comes from the network first so that an online reload loads the current release, as
it does on any website. The 3-second limit keeps a connection that accepts requests and never
answers them from leaving the tab blank. When the limit passes, the worker serves the cached
document and ignores whatever the network returns later. The worker never stores a document it
got from the network. Offline, the document is the one from the precache, and every file it names
is in the same cache.

Precached files come from the cache first because their bytes cannot differ from the server's:
files under `/assets/` are named by content, pack folders are versioned, and the icons are part of
the same build. The worker looks in its own cache and then in any other `vernacular-shell-` cache.
The second lookup matters when a page loaded a newer document from the network while the older
worker still controls it. The newer worker has usually installed by then and is waiting, and its
cache holds the chunks that page will ask for.

A navigation falls back only to the worker's own cache, so the offline document and its files
come from one build.

### A new version takes over at the next start

The worker does not call `skipWaiting`. A new worker installs in the background, fills its cache,
and waits. It becomes active when no tab of the application is open, which in practice is the
next start. On `activate` it deletes every other `vernacular-shell-` cache and calls
`clients.claim()`.

The first install has no older worker to wait for, so it activates at once, and `claim` puts the
open page under its control. A first session that goes offline can still load the 3D chunks.

The application shows no update notice and has no "reload to update" action. The page's code
already follows the network: an online reload runs the current release whichever worker is
active. The waiting worker only decides which build opens offline, and that copy can lag by one
start without harm.

Taking over at once, as the scaffold does, would delete the old cache under an open editor. That
tab would then ask for one of its on-demand chunks, by a name the new cache does not hold and the
server may no longer serve.

### What stays out of the cache

- Project data. It lives in OPFS, IndexedDB, or a folder the user picked, and never travels
  through `fetch`.
- Custom assets and the user library, for the same reason.
- Models and textures of older pack versions. A project that still names an item of an older
  version needs the network for its model. The specification gives the worker the manifest and
  the thumbnails only, and ADR-0229 gives asset bodies to the shared asset store. The owner ruled
  that the newest version's models and textures are cached until that store exists. When it does,
  the rule for `packs/<pack>/assets/*` leaves the allowlist.
- The license, notice, and changelog files of a pack.
- `service-worker.js` and `mockServiceWorker.js`.
- Everything on another origin, including the font stylesheet and the font files. Offline, the
  interface uses the fallback fonts of its font stack.
- Any response the page fetched at run time. Only the install step writes.

### Where the code lives

The logic goes in `storage/service-worker/`, as pure functions over an injected cache store, an
injected `fetch`, and an injected worker scope, with unit tests that need no browser.
`src/service-worker.ts` keeps the placeholder token and one call. ADR-0023's rule still holds:
only the worker entry imports these modules, and the `storage/` barrel does not export them, so
the build folds them into one file. The stamp step now checks that.

### How the end-to-end tests work

The suite blocks service workers by default (`serviceWorkers: 'block'` in `playwright.config.ts`).
A worker that answers `/assets/` requests from its cache would hide them from the `page.route`
calls in the scene specs, and it would hide them at a moment that depends on install timing. The
worker specs opt in with `test.use({ serviceWorkers: 'allow' })`.

`e2e/tests/offline-shell.spec.ts` runs the real failure, not an emulation of it. The spec serves
`dist/` from its own server (`createStaticServer` in `scripts/serve-static.mjs`) on a port the
system picks. That server answers 404 for `/` today, so it first learns to answer a folder with
its `index.html`. The spec loads the application, waits for `navigator.serviceWorker.ready`,
which resolves only after the install has filled the cache, and then closes the server and its
open connections. With the server gone it checks that:

1. a reload shows the start of the application;
2. a new page at `/#/projects` shows the Projects page;
3. every file under `dist/assets/`, each pack manifest, and every model and texture of the newest
   pack version can still be fetched from the page;
4. a fetch of a model of an older pack version fails;
5. the origin has one `vernacular-shell-` cache, and it holds no model or texture of an older
   pack version.

The spec runs in the Chromium, Firefox, and WebKit projects.

`e2e/tests/offline-shell-update.spec.ts` covers the takeover. It makes a second build in a
temporary folder by copying `dist/`, adding a marker to `index.html`, and running the stamp step
again. It loads the first build, restarts its server on the same port from the second folder, and
reloads. The page shows the marker, a worker is waiting, and two shell caches exist. After the
page closes and a new one opens, the old cache is gone, and the marker still shows with the
server stopped. This spec runs on Chromium only, which the owner confirmed. The unit tests cover
the lifecycle logic, and one real browser is enough to check the wiring.

## Version skew between the cached build and stored plans

Plan data is never in the shell cache. It lives in browser storage or in a folder the user
picked, and every build that runs on the origin reads the same copy. So the worker opens one new
way for an older build to meet a plan that a newer build has already brought up to its format
(#848). Before this record, a start with no network showed the browser's error page. Now it runs
the build in the cache, and that build can be older than the one that last saved the plan.

In the usual case the two match: the new worker installs while the new page runs and takes over
at the next start. They differ in two cases.

- The connection dropped before the newer worker finished its install. The page came from the
  network and saved in the newer format, and the cache still holds the build before it.
- A tab reloads on a stalled connection while the older worker still controls it. After 3 seconds
  that worker serves its own, older document.

What the older build does today, read from the code at `1539b491`:

- It refuses a `vernacular.json` at a higher `schemaVersion` than its own
  (`core/format/codec/read-stored-document.ts`, failure `newer-version`). It has no read-only
  mode (ADR-0190). The open fails with the sentence "A newer version of Vernacular made this
  project." Other projects still open.
- If the project folder holds a second plan file at or below the build's version
  (`vernacular.format-<N>.json`), the project opens from that file
  (`storage/documents/document-store.ts`).
- It never writes over the newer file. A save goes to its own second plan file beside it
  (`storage/documents/save-target.ts`, ADR-0214), and the user later chooses between the two.
- A file at the same `schemaVersion` and a higher `schemaRevision` opens. The check is tolerant,
  a notice says a newer build saved the file, and a save keeps the fields the older build does
  not know (ADR-0178, ADR-0184).
- The browser databases are at version 1 in every build so far. Once a build raises one, an
  older build's open of that database rejects in the browser. No build has done that yet, and the
  first one that does has to say what the older build shows.

The worker changes none of these rules. It does not read plan data and has no schema check of its
own. What changes is how often the rules apply: a case that needed a second device or a synced
folder can now happen in one browser. The outcome is the one ADR-0214 already settled. The older
build refuses the project and loses no data, and the next start with a working connection runs
the newest build, which reads the plan.

The skew also weighs on two choices in this record. Network first means an older build never
runs while the network answers in time. With cache first, the older build would start every time
until the new worker took over. And a short limit on the document fetch brings the older build
back more often on slow connections, which is a reason not to go below 3 seconds.

This record does not change the sentence the user reads when the open fails. Offline, "connect
to the internet and reload to update Vernacular" would be more useful, and that belongs to #848,
in the session and application layers. The worker needs no change for it.

## Alternatives considered

Cache first for the document, with an update notice. The application would always start from the
device and never wait for the network. But a reload would keep showing the old release until
every tab closed, so the application would need a notice with a reload action and a rule for
other open tabs. A bad worker release could also hold returning users on a broken build. Network
first for the document keeps online behavior as it is today and needs no new interface.

Taking over at once with `skipWaiting`. Rejected for the reason given under "A new version takes
over at the next start".

Caching whatever the page requests. That is simple, but it misses the on-demand chunks, and
nothing bounds what ends up in the cache.

A precaching library. It would be a runtime dependency under the cooldown for a small amount of
worker logic.

The release version or the commit id as the cache name. Either changes when no shipped file did,
and neither changes when a rebuild alters a file. The content hash follows the files.

Offline emulation in the browser for the test. Whether emulation also covers a worker's own
requests was not checked for each browser. A closed server fails the same way in all of them.

## Consequences

- After one online visit, the application opens with no network, at any project address, with
  the 3D view, the library thumbnails, and the models and textures of the newest starter pack.
- Online behavior does not change. The document comes from the network, and every cached file is
  identical, byte for byte, to the server's copy.
- The first visit downloads the precache list in the background. Where the host sends cache
  headers for `/assets/`, the HTTP cache supplies those files and the cost is small. Each release
  fetches the list again. A later change could copy unchanged entries from the old cache: the
  per-entry hashes already allow it, and the list format would not change.
- The host must serve the built files byte for byte. A host that rewrites HTML or scripts on the
  way out makes every install fail. The application then works online as before and has no
  offline copy, and only the browser console says so.
- On a connection that stalls, an online start can run the cached build after 3 seconds. The next
  reload on a working connection gets the current one.
- Offline, a model or texture of an older pack version does not load, and the interface falls
  back to system fonts.
- An offline start can run a build older than the one that last saved a plan. That build refuses
  the plan and does not change it ("Version skew between the cached build and stored plans").
- The pack models and textures add about 0.8 MB to the precache.
- `pnpm build` gains a step. A `dist/` made by `vite build` alone has a worker that does nothing.
- Journeys no longer run under the worker. The two worker specs are the only end-to-end coverage
  of it.
- `scripts/build/` and `storage/service-worker/` shape what the end-to-end suite loads, so the CI
  path rules in `scripts/ci/decide.mjs` gain both.

## Owner rulings

The owner ruled on these on 2 December 2026.

1. Starter pack models and textures. The worker caches those of the newest pack version, about
   0.8 MB. This goes beyond sections 4.10 and 5.9 of the design specification, which name the
   manifest and the thumbnails only, and the specification edit that lands with the code says so.
2. The takeover spec runs in Chromium only.
3. Fonts. Serving the font files from the application's own origin would put them under
   `/assets/` and in the precache with no change to the worker. That is a change to the design
   language, and it gets its own follow-up issue. Until then the interface uses fallback fonts
   offline.

The owner ruled on the two choices this record had left open on 4 December 2026.

4. The document comes from the network first, as this record proposes. Cache first would start
   faster on a slow connection, but it needs an update notice and runs an older build more often.
5. The 3-second limit on the document fetch stays as written.

## References

- Design specification, sections 4.10, 5.9, and 11.
- `docs/specs/2026-11-15-session-layer-and-document-identity.md`, section 3 (a project address
  asks the server for the shell only).
- ADR-0023 (the scaffold this record builds on and amends).
- ADR-0188 (project addresses are fragments).
- ADR-0229 (asset bodies belong to the shared asset store).
- ADR-0178, ADR-0184, ADR-0190, and ADR-0214 (what a build does with a plan a newer build saved).
- Issue #848 (an older build that meets plan data a newer build migrated).
- ADR-0171 (the open choices for the end-to-end path rules).
- Plan: `docs/plans/2026-12-02-offline-application-shell.md`.

## Update (2026-12-26): the worker answers for the files of another build

The request table gains one class. A same-origin `GET` under `/assets/` or `/packs/` that the list of
this build does not name is answered from any shell cache, and from the network when none has it. The
second lookup that this record describes did not happen before, because the worker left such a request
to the browser. Models of older pack versions still need the network, since no cache holds them. See
[[ADR-0330-how-the-3d-camera-zooms-near-its-pivot-which-key-press-a-walk-takes-and-what-a-file-or-folder-reports]], rule 11.
