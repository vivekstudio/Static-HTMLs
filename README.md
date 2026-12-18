# Static HTMLs

Small tools that each live in a single HTML file, plus **static serves**, a
launcher page that lists them. Everything runs in the browser: no build step,
no server code, nothing loaded from other sites.

## What's here

| File | What it is |
| --- | --- |
| `index.html` | **static serves**: tiles for every page and service you want one click away, grouped under headings, with a settings panel to edit them. |
| `vic-fhb-calculator.html` | Victorian first home buyer planner: stamp duty, Help to Buy and 5% Deposit Scheme comparison, repayments and equity over time. Rates as at 10 July 2026. |
| `links.json` | The shared list of tiles the launcher shows. |
| `static-serves.js` | The launcher's helpers, shared by the page and the tests. |

## Run it

Serve the folder with any static file server, for example:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/>. Opening `index.html` straight from disk
also works, but the browser won't read `links.json` that way, so you'll see
the built-in list in `static-serves.js` instead.

## Add a page

1. Drop the new single-file page in the repo root.
2. Add a line for it to `links.json`, with a relative address such as
   `./my-tool.html` so it works whatever folder the site is served from.
3. Copy the same entry into `FALLBACK_LINKS` in `static-serves.js`.
4. Run the tests.

You can also build the list in the launcher's **Settings** panel, press
**Download JSON** and save the file over `links.json`: it's the same format.

## How the launcher picks its links

- With no edits in this browser, it shows `links.json`.
- Once you change anything in Settings, your list is saved in this browser
  (localStorage) and wins over `links.json`.
- **Reset to shared list** drops this browser's edits and goes back to
  `links.json`.
- Links starting with `./`, `../`, `/` or `#` are internal. Anything else gets
  `https://` added if it has no scheme. `javascript:` and `data:` links are
  refused.

## Tests

Needs Node 20 or newer and nothing else.

```sh
npm test
```

They check the launcher's helpers, that `links.json` is valid, that every
internal link points at a real file, that every page is listed, and that each
page is a self-contained file with a title and a viewport. GitHub Actions runs
them on every pull request.
