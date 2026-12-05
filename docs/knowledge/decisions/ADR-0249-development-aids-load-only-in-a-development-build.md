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
    e2e/tests/extra-packs-production-build.spec.ts,
  ]
status: current
updated: 2026-12-05
---

# ADR-0249: Development aids load only in a development build

## Status

Current. Landed with the branch `feat/dev-server-extra-packs`. The `surfaceTextures` parameter of
`docs/plans/2026-12-05-image-textures.md` is the next aid to follow the rule.

## Context

Someone working on the library needs to see a format 2 pack in the running app before it is
published. A pack folder under `public/packs` is served by the development server, but the
library lists only the starter packs, so the folder stays invisible. The app needs a way to name
extra packs at load time.

Such a switch reads a URL parameter or an environment value. In a production build a crafted
address could make the app fetch and list a pack that was never part of the release. ADR-0229 makes the starter packs the only packs a build
ships and routes every other pack through the distribution catalog. A development shortcut that
also worked in production would be a second route around that, with no review.

## Decision

### One flag decides

`isDevelopmentBuild()` in `app/development-build.ts` reads the build flag and returns it. Every
development aid asks that function and nothing else. When it returns false, a URL parameter or
environment value that belongs to a development aid has no effect: the app does not read it,
does not fetch anything for it, and does not log anything about it. The production end-to-end
test `e2e/tests/extra-packs-production-build.spec.ts` opens the app with the `packs` parameter
set and checks that no request goes out for the named folder and no item from it appears in the
library.

### Extra packs are the first aid

`extraPackNames` in `app/extra-dev-packs.ts` turns a request into a list of folder names. The
request carries the build flag, the value of the `packs` URL parameter, and the value of
`VITE_EXTRA_PACKS`. A production build gets an empty list. In a development build the URL
parameter, when present, replaces the environment value, so `?packs=` with no value switches the
list off for one page. Names are separated by commas, trimmed, and checked against a plain
folder pattern, so a name with a slash or `..` is dropped. Duplicates are removed.

`createExtraPackSources` in `app/create-asset-library-registry.ts` builds one pack source for
each name, read from `/packs/<name>`. They follow the starter packs in the registry, so a hash
that two packs share resolves to the starter copy (ADR-0229).

### Extra packs are not a distribution route

An extra pack is a development aid. It reaches no one but the person who opened the page, it
sits outside the catalog, and a build never ships it. Publishing a pack, its license checks, and
its integrity rules stay as ADR-0229 and the distribution specification set them. A pack in the
extra list must still pass the same manifest validation as any other.

### A development check may read the manifest a second time

`warnAboutUnloadableExtraPacks` in `app/extra-pack-check.ts` fetches each extra pack's
`manifest.json` and runs `validatePackManifest` from `core/`. It writes one console warning for
each pack that cannot load, naming the first problem found. The pack source reads the same
manifest on its own, so the file is fetched twice. That is accepted. The reader that production
uses stays free of diagnostics, and the extra request exists only where the gate allows it. The
check never rejects, so a broken pack cannot stop the app from starting.

## Consequences

- A new development aid has a fixed place to ask whether it may act, and a fixed test shape: a
  production build ignores it.
- The `packs` parameter and `VITE_EXTRA_PACKS` are two new configuration axes. The project skill
  that lists configuration axes needs both added by its owner.
- A pack folder left under `public/packs` is still copied into the output of a local build,
  though that build never lists it. Keeping such a folder out of commits is the contributor's
  job; `CONTRIBUTING.md` says so.
- A local production build or preview cannot show an extra pack. Showing one needs the
  development server.

## Alternatives considered

- A second, explicit build-time switch that lets a local production build list extra packs. It
  would let a preview show an extra pack, but it weakens the rule that a production build
  ignores the aid.
- Joining the URL list and the environment list. A page could then never switch the
  environment's list off, so the URL parameter replaces it.
