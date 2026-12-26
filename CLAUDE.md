# shaunakshende.com

Shaunak Shende's personal website: one static page, no packages.

## Where things are

- `content.json`: every word and link on the site. Most requests only touch this file.
- `public/style.css`: the design. Fonts, colors and page width are the variables at the top.
- `public/`: files copied to the site as they are (favicon, a CV PDF if one is added).
- `build.mjs`: turns `content.json` into `dist/index.html` and `dist/llms.txt`.
- `dist/`: generated. Never edit it.

## Making a change

1. Edit `content.json`, and set `updated` to today's date (YYYY-MM-DD).
2. Run `node build.mjs`. It stops with a message if something is missing or a link is malformed.
3. Preview with `node build.mjs --serve` at http://localhost:4321.
4. Pushing to `main` publishes the site through GitHub Actions, once GitHub Pages is turned on (Settings > Pages > Source: GitHub Actions). www.shaunakshende.com still points to the old host until its DNS is changed.

## Rules

- This repository is public. No phone number, home address, job search notes or unpublished work.
- Do not invent facts. Check publication details against the DOI.
- Publications are newest first, in the citation style already used, with the DOI link in `url`.
- To add a section, add another `{ "title", "items" }` to `sections`. `bio` and item text accept `[label](https://...)` links.
- Keep the design plain: one column, Times, no scripts.
