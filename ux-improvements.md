# LayGenD usability improvements

Darshan asked (2026-12-01) for LayGenD to be friendlier to use, in how it works and how it looks. He approved all of the suggestions below ("check all the above suggestions and implement").

They are built one release at a time, and each release is reported in the thread. LayGenD stays a grey wireframe tool. These changes affect only the tool's own interface, not the mockup images.

| # | Improvement | What it does | Release | Status |
|---|---|---|---|---|
| 1 | Smarter snapping | Snaps to the left, centre, right, top, middle and bottom of the safe area, the play area above the ribbon, the element's container (its popup) and other elements, including the top of the ribbon. The container centre pulls hardest (18 px instead of 8), so a box lands centred when nothing else is near. Guide colours: pink for elements, green for container edges, yellow for container centre. "Centre ↔" and "Centre ↕" buttons (keys C and V) centre the selection in its container. Alt still moves freely | A | Done |
| 2 | Default logo text | "Game Logo" instead of "Placeholder Game" | A | Done |
| 3 | Cleaner app layout | Top bar with the main actions (Undo, Redo, Download screen, Download all). Form on the left, canvas in the middle. Consistent spacing, icons and clearer buttons | B | Done |
| 4 | Screen filmstrip | Small thumbnails of every screen, grouped in flow order, instead of plain text tabs. Release E: replaced by icon cards with the bold screen type and feature name, since the tiny images were unreadable | B, E | Done |
| 5 | Zoom | Fit, 100 percent, zoom in and out (also Ctrl + mouse wheel), for precise editing | B | Done |
| 6 | Problems panel | Warnings and errors fold into a badge with a count. Clicking one jumps to its screen | C | Done |
| 7 | Quick-start templates | Cut on 2026-12-02 (Darshan: "too many options/templates"): the dropdown now holds only grid sizes 3x3, 4x4, 5x3, 5x5, 6x6; everything else is set in the form. Before: default, 4 buy options, jackpot 5x3, 7-column variable, banner + tube + win summary, custom 8x8. Undo brings the previous setup back | C | Done |
| 8 | Shortcuts help | Press ? or the Shortcuts button to see every keyboard shortcut. New keys: [ and ] for the previous and next screen | C | Done |
| 9 | Autosave | The current setup is kept in the viewer's own browser and restored when the page is reopened, with a "Start fresh" button. It is per viewer and not shared. Replaced 2026-12-02 by saved projects (architecture 22): many named projects, New project instead of Start fresh | D | Done |
| 10 | Export dialog | "Download screens…" opens a dialog to pick which screens to save, the format, the JPG quality and the safe area outline, with a preview of every file name. Ctrl+S saves the current screen, Ctrl+Shift+S opens the dialog | D | Done |

All 10 improvements are done (2026-12-01). They are covered by `tests/editor-check.js` sections 14 to 17.

Update 2026-12-02: a Landscape / Portrait switch sits above the preview (architecture 21). Fit zoom fits a portrait canvas to the window height, and the header shows the current canvas and safe area sizes.
