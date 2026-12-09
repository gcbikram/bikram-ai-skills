# Deck and README Pictures

This folder builds `docs/agentic-engineering.pptx` and the pictures in `docs/images/`. It is not
part of the npm package: the root `package.json` publishes only the installer and its content.

| File | What it does |
|---|---|
| `build-deck.js` | Builds the deck with pptxgenjs: theme, layouts, sections, slides and speaker notes. |
| `theme.js` | Writes the theme name and colours into the deck after pptxgenjs saves it. |
| `fit_check.py` | Measures every text box and table cell with the real fonts and reports text that does not fit. |
| `images.py` | Exports chosen slides as PNG and writes the terminal pictures (`install.svg`, `guard.svg`). |

## Set Up Once

Node 20 or later, Python 3.10 or later and LibreOffice (for the slide pictures only).

```bash
cd docs/src
npm install
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt     # macOS or Linux: .venv/bin/pip
```

`fit_check.py` reads Calibri, Cambria and Courier New from `C:/Windows/Fonts`. On macOS or
Linux, change the paths in `FONTS` or skip the check.

## Change the Deck

1. Edit the slide in `build-deck.js`. Content slides use the `CONTENT` layout and the helpers
   `text`, `hline`, `redline`, `arrow`, `outline`, `solid` and `schedule`. Colours come from the
   theme (`INK`, `RULE`, `REDLINE`, `NIGHT` and so on), never hex.
2. Activate the virtual environment, then build and check:

   ```bash
   source .venv/Scripts/activate   # PowerShell: .venv\Scripts\Activate.ps1; macOS or Linux: .venv/bin/activate
   npm run deck
   npm run check
   ```

   `npm run all` builds the deck, checks it and exports the pictures in one go. The Python steps
   call `python`, so they need the virtual environment active.

   A table cell reported as a few hundredths of an inch short is fine: table rows grow to fit.
3. Look at the result. Render it with LibreOffice and read the slides, or open it in PowerPoint.
4. If a slide shown in the README moved or changed, update the numbers in `SLIDES` in
   `images.py` and run `npm run images`.

## Change a Terminal Picture

Edit `INSTALL` or `GUARD` in `images.py`, then run `python images.py --svg-only` with the virtual environment active.
`install.svg` should match the real output of `npx bikram-ai-skills install`. In `guard.svg` the
deny message is the hook's real text; the agent's reply is an example, and the README says so.

## Design Direction

The deck reads as an architect's drawing set: drafting-paper neutrals, hairline rules, regular
weights and no icons. Keep these rules when adding a slide.

- One redline per slide. It marks the single thing that matters, such as the key term or the
  current step. A second redline on the same slide dilutes it.
- Hierarchy comes from size and the ink, secondary and muted text colours, not from bold.
- Hairlines and outlined boxes carry structure. The dark `NIGHT` panel is for code, terminals and
  the installer in the drawing, nowhere else.
- Vary the layout: contrast columns, schedules, tables, drawings. Avoid rows of equal cards.

## Writing Style

The slides follow the `my-writing-style` rules: third person, British spelling, no Oxford comma,
Title Case headings, one message per slide and a short follow-on sentence for the "why".
