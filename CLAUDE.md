# shaunakshende.com

Shaunak Shende's personal website: two static pages (home and CV), no packages.

## Where things are

- `content.json`: every word and link on the site. Most requests only touch this file. `sections` is the home page; `cv.sections` is the CV page, where publications live. `videos` is the Simulations section on the home page, under the links. `tagline` and `shareText` are what people see when the link is shared in a message.
- `public/style.css`: the design. Fonts, colors and page width are the variables at the top.
- `public/`: files copied to the site as they are (favicon, and `cv.pdf`, the public CV). A link in `content.json` can name one of these files.
- `public/videos/`: each video as `name.mp4` (H.264, no sound, about 1 MB or less) and `name.jpg`, the still shown before it plays. Only published work.
- `build.mjs`: turns `content.json` into `dist/index.html`, `dist/cv.html` and `dist/llms.txt`.
- `dist/`: generated. Never edit it.

## Making a change

1. Edit `content.json`, and set `updated` to today's date (YYYY-MM-DD).
2. Run `node build.mjs`. It stops with a message if something is missing or a link is malformed.
3. Preview with `node build.mjs --serve` at http://localhost:4321.
4. Pushing to `main` publishes the site through GitHub Actions, once GitHub Pages is turned on (Settings > Pages > Source: GitHub Actions). www.shaunakshende.com still points to the old host until its DNS is changed.

## Rules

- The CV page and `public/cv.pdf` are separate: a change to one usually needs the same change in the other. The PDF is built outside this repository.
- `public/cv.pdf` must be the public CV, with no phone number. Never replace it with a full resume.
- This repository is public. No phone number, home address, job search notes or unpublished work.
- Do not invent facts. Check publication details against the DOI.
- Publications are newest first, in the citation style already used, with the DOI link in `url`.
- To add a section, add another `{ "title", "items" }` to `sections`. An item is `{ "text", "url" }` or `{ "title", "org", "dates", "group", "bullets" }` (`url` and `group` are optional). `bio` and item text accept `[label](https://...)` links.
- Keep the design plain: one column, Times, no scripts.
