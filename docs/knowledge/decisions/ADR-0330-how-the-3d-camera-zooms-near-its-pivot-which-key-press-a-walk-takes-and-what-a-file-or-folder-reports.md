---
slug: decisions/ADR-0330-how-the-3d-camera-zooms-near-its-pivot-which-key-press-a-walk-takes-and-what-a-file-or-folder-reports
title: 'ADR-0330: How the 3D camera zooms near its pivot, which key press a walk takes, and what a file or folder reports'
type: decision
tags:
  [camera, navigation, keyboard, walk, color, service-worker, offline, notices, folders, storage]
related:
  [
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0064-three-dimensional-camera-navigation,
    decisions/ADR-0083-three-dimensional-camera-presets,
    decisions/ADR-0170-scene-session-state-in-a-bridge-provider,
    decisions/ADR-0178-schema-version-and-revision,
    decisions/ADR-0242-the-service-worker-serves-the-shell-from-a-build-hash-precache,
    decisions/ADR-0270-a-pattern-finish-is-drawn-from-a-registry-motif-as-a-repeating-texture,
    decisions/ADR-0288-a-new-chimney-stack-snaps-flush-to-a-wall-face-and-r-turns-it-square-to-its-room,
  ]
sourceFiles:
  [
    docs/specs/2026-06-12-three-dimensional-camera-navigation.md,
    docs/specs/2026-12-18-command-layer.md,
    bridge/react/orbit-camera-controls.tsx,
    bridge/react/scene-camera-effects.tsx,
    bridge/react/use-scene-navigation.ts,
    bridge/react/walk-session.ts,
    core/color/color.ts,
    core/format/codec/revision.ts,
    core/model/paint.ts,
    core/model/rule-breaks-of.ts,
    engine/scene/orbit-controls.ts,
    session/handle/read-for-open.ts,
    storage/filesystem/folder-access.ts,
    storage/service-worker/shell-request.ts,
  ]
status: current
updated: 2026-12-26
---

# ADR-0330: How the 3D camera zooms near its pivot, which key press a walk takes, and what a file or folder reports

## Status

Current. It amends ADR-0064, ADR-0083, ADR-0170, ADR-0242, and ADR-0288, which each carry a short
note. The schema does not change. The choices marked as defaults were made without an owner decision
and are open to change.

## Context

Nine defects found after version 0.5.0 have small corrections, but several of them need a rule that
no record states.

The orbit controls change the camera distance by a share of that distance, and they pan by a share
of it too. "Doorway" puts the pivot 1 mm in front of the camera, so the view turns on the spot. One
wheel step then moves the camera by 0.05 mm, and a pan hardly moves it at all.

A walk moves the camera and leaves the orbit pivot where it was. The first orbit step after the walk
turned the view back to that old pivot.

Two listeners can answer one press of R. With a chair on the pointer and a walk in the other half
of the split view, R turned the chair and also shut every door. ADR-0288 ranks the walk above a
selected stack and says nothing about a tool.

A stored color holds an sRGB hex and an OKLab value. The file format asks only that the hex is a
text. A file edited by hand, or written by another program, can hold `tan` or `#c8a070ff`. The
pattern renderer threw on such a text, and the whole 3D view went blank. A solid color written
without its `#` was drawn white in 3D, although the pattern renderer could read it.

The last three concern files. The worker of the running version did not answer for files of the next
version, although it was written to look them up. An imported or restored project from a newer build
opened without the notice that an ordinary open gives. A remembered folder that was moved still
passed the permission request. The read found no plan file in it, so the project was then reported as
not stored in this browser.

## Decision

### Colors

1. A color shows its hex when the hex can be read (3 or 6 digits, as today). A hex without `#`, or
   with spaces around it, is drawn as if it were written with `#`. Otherwise the color shows its
   OKLab value, which ADR-0056 and the design specification name as the canonical form, with each
   channel held inside sRGB. When that value is not three finite numbers, or is too large to convert
   to sRGB, it shows the neutral tint of an unpainted surface. Every drawing of a finish uses this
   one rule, in the plan and in 3D.
2. The stored text is kept. Nothing rewrites it until the user chooses another color.
3. An unreadable color of a finish is a broken rule that only the project check reports, once for
   each surface. The notice about problems in the file therefore appears when it opens. No command
   refuses for it (default). Section 10.4 of the command layer specification lists the rule.

### Zoom, pan, and the pivot

4. Zoom and pan work as if the pivot were at least 2000 mm away. A wheel step near the pivot moves
   the camera about 100 mm. Farther than 2000 mm nothing changes. The number is a default.
5. A zoom in that would reach the pivot moves the pivot ahead with the camera, which stays 1 mm
   behind it. A zoom out leaves the pivot where it is. A drag after "Doorway" still turns around the
   standing point.
6. When a walk ends, the pivot goes to the line of sight, 1 mm ahead of the camera. The first orbit
   step starts from the present view and turns on the spot, as after "Doorway". A canvas that closes
   during a walk reports the pivot by the same rule.
7. A preset takes the camera from the automatic framing when its pose is applied, and not when the
   button is pressed. In an empty scene a preset has no pose, so the first wall is still framed. The
   buttons stay available there (default).

### Keys during a walk

8. A tool with something to place takes R before the walk does. This holds for a chosen piece of
   furniture and for the Chimney tool, and for Shift+R. With the furniture tool and no chosen piece,
   the walk gets the key. A selected element still yields to the walk, as ADR-0288 decided: a turn
   of a selection edits the project, and a turn of a ghost edits nothing. An open dialog still holds
   R back from the tool and from the walk.
9. The walk leaves alone any key press that another listener has already used or claimed.
10. One press of E changes one door or sash once, however long the key is held.

### Files and folders

11. The worker also answers for a `GET` of its own origin under `/assets/` or `/packs/` that its
    list does not name. It looks in every shell cache and then asks the network. Both folders have
    names that change with their content or version, so a cached answer cannot be stale.
12. A project says that a newer build saved it whenever a handle starts from it. That covers an
    import, a restored copy, a recovery copy opened as new, and a second file opened as new. A
    restore can repeat a notice that the open project gave before (default).
13. A remembered folder counts as reachable only after one read of its listing succeeds. A folder
    that is not found is "missing", and one that refuses the read is "denied". The dialogs and the
    export messages for those two answers exist already.

## Alternatives considered

- Put the Doorway pivot 2 m into the room. Zoom and pan would work with no other change, but a drag
  would swing the camera out of the doorway and through the wall beside it.
- Give the walk R in every case. The user would then have no way to turn a ghost in the split view
  while walking, and the library says "R to rotate" next to the chosen piece.
- Refuse a file with an unreadable color. The rest of the project is sound, and the color is usually
  still there in OKLab.
- Make the preset buttons unavailable in an empty scene. That needs a reason text for six buttons.
  Leaving the framing on is enough to correct the defect.

## Consequences

- After a walk, a drag looks around. To circle the house again the user presses "Reset view" or a
  preset.
- The engine keeps its own subclass of the orbit controls. It uses public members only.
- A request for a file that no cache has now passes through the worker to the network. It fails
  offline as before.
- Opening a folder project costs one more directory read.
