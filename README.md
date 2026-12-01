# LayGenD

Browser tool that generates static slot game mockup images (2500 x 999 px, safe area 1777 x 999) from basic game info, using placeholder art.

## Use it

Open `index.html` in Chrome, Edge, Firefox or Safari. Nothing to install, no network needed.

- Left: config form, plus Import / Export JSON and a raw JSON editor.
- Right: screen tabs, live preview (safe area overlay toggle), "Download this screen" and "Download all screens (ZIP)".

## Status (work in progress)

Built: canvas and safe area, layout zones, grids (5x3, 5x4, 6x5, 7 column variable, custom), logo positions, mascot, jackpot bar, feature backdrop, multiplier tube, win summary, fixed bottom ribbon, buy feature rule (1 / 2 stacked / 3+ popup), Re-buy state, Buy Feature popup, Confirm Buy (popup and side button), bet group popups, PNG/JPG/ZIP export, seeded symbols.

Pending answers from Darshan: placeholder style and palettes, big win tiers, free game intro / in-play / outro screens.

## Files

- [problemstatement.md](problemstatement.md): full problem statement, layout rules, screens, inputs and acceptance criteria.
- `index.html`: the whole tool (single file).
- `references/`: layout reference screenshots (third-party games, layout reference only).
