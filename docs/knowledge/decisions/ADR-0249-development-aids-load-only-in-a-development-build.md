---
slug: decisions/ADR-0249-development-aids-load-only-in-a-development-build
title: 'ADR-0249: Development aids load only in a development build'
type: decision
tags: [app, assets, packs, development, configuration, production, diagnostics]
related:
  [
    decisions/ADR-0219-pack-assets-carry-textures,
    decisions/ADR-0229-one-library-over-a-shared-hash-addressed-asset-store,
  ]
sourceFiles:
  [
    docs/plans/2026-12-05-dev-server-extra-packs.md,
    app/development-build.ts,
    app/extra-dev-packs.ts,
    app/extra-pack-check.ts,
    app/create-asset-library-registry.ts,
    storage/assets/fetch-pack-reader.ts,
    e2e/tests/extra-packs-production-build.spec.ts,
  ]
status: current
updated: 2026-12-14
---

# ADR-0249: Development aids load only in a development build

## Status

Current. Landed with #1273 and #1272. The `surfaceTextures` parameter of
`docs/plans/2026-12-05-image-textures.md` is the next aid to follow the rule.

## Context

Someone working on the library needs to see a format 2 pack in the running app before it is
published. A pack folder under `public/packs` is served by the development server, but the
library lists only the starter packs, so the folder stays invisible. The app needs a way to name
extra packs at load time.

Such a switch reads a URL parameter or an environment value. In a production build a crafted
address could make the app fetch and list a pack that was never part of the release. ADR-0229
makes the starter packs the only packs a build ships and routes every other pack through the
distribution catalog. A development shortcut that also worked in production would be a second
route around that, with no review.

## Decision

### One flag decides

`isDevelopmentBuild()` in `app/development-build.ts` reads the build flag and returns it. Every
development aid asks that function and nothing else. When it returns false, a URL parameter or
environment value that belongs to a development aid has no effect: the app ignores it,
fetches nothing for it, and logs nothing about it. This rule covers development aids added from
this decision on. The test and preview parameters that exist today (`fixture`, `e2e`,
`e2e-storage`, `theme-preview`) are honored by a production build under ADR-0045 and ADR-0154
and are outside this rule. The production end-to-end test
`e2e/tests/extra-packs-production-build.spec.ts` opens the app with the `packs` parameter set and
checks that no request goes out for the named folder and no item from it appears in the library.

### Extra packs are the first aid

`extraPackNames` in `app/extra-dev-packs.ts` turns a request into a list of folder names. The
request carries the build flag, the value of the `packs` URL parameter, and the value of
`VITE_EXTRA_PACKS`. A production build gets an empty list. In a development build the URL
parameter, when present, replaces the environment value, so `?packs=` with no value switches the
list off for one page. Names are separated by commas, trimmed, and checked against a plain
folder pattern, so a name with a slash or `..` is dropped. Duplicates are removed.

`createExtraPackSources` in `app/create-asset-library-registry.ts` builds one pack source for
each name, read from `/packs/<name>`. A name equal to a bundled starter pack folder is skipped,
because the starter pack sources already serve it. The extra sources follow the starter packs in
the registry, so a hash that two packs share resolves to the starter copy (ADR-0229).

### Extra packs are not a distribution route

An extra pack is a development aid. It reaches no one but the person who opened the page, it
sits outside the catalog, and a build never ships it. Publishing a pack, its license checks, and
its integrity rules stay as ADR-0229 and the distribution specification set them. A pack in the
extra list must still pass the same manifest validation as any other.

### A development check may read the manifest a second time

`warnAboutUnloadableExtraPacks` in `app/extra-pack-check.ts` fetches each extra pack's
`manifest.json` and runs `validatePackManifest` from `core/`. It writes one console warning for
each pack that cannot load, naming the first problem found. Each pack warns once per page load,
however often the library is built. The pack source reads the same manifest on its own, so the
file is fetched a second time. That is accepted. The reader that production
uses stays free of diagnostics, and the extra request exists only where the gate allows it. The
check never rejects, so a broken pack cannot stop the app from starting.

One change sits below `app/`. The fetch pack reader reads a manifest answer with status 200
whose body is not JSON as an empty pack. The development server answers a missing file with an
HTML page and status 200, so without this a wrong folder name would reject the whole library
list. The rule holds for every pack, in production as well. Any other failure while reading the
body still rejects. Reporting a starter pack whose manifest reads as empty is tracked in #1284.

## Consequences

- A new development aid has a fixed place to ask whether it may act, and a fixed test shape: a
  production build ignores it.
- The `packs` parameter and `VITE_EXTRA_PACKS` are two new configuration axes. The project skill
  that lists configuration axes lists both.
- A pack folder left under `public/packs` is still copied into the output of a local build,
  though that build never lists it. A `.gitignore` rule ignores every folder there except the
  starter pack folders, so such a folder cannot be committed by accident.
- A local production build or preview cannot show an extra pack. Showing one needs the
  development server.

## Alternatives considered

- Leaving extra pack folders visible to git and relying on review. Rejected: a folder kept
  there for local work shows as untracked and could be committed by accident.
- A second, explicit build-time switch that lets a local production build list extra packs. It
  would let a preview show an extra pack, but it weakens the rule that a production build
  ignores the aid.
- Joining the URL list and the environment list. A page could then never switch the
  environment's list off, so the URL parameter replaces it.

## Update, 2026-12-06: the surface texture override has landed

The `surfaceTextures` parameter that this record named as the next aid now exists, built for #1272 and described in ADR-0250. It loads only in a development build, saves nothing, and dispatches no command. A finish stored in the document wins over it.

## Update, 2026-12-14: the surface texture override is gone

#1294 removed the `surfaceTextures` parameter, its override module, its context, and the production-build check that pinned it. The saved treatment replaced it, so this record has no development aid left to name as next. The rule itself is unchanged.
