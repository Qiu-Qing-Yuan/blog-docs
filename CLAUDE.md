# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Personal blog "沉潜" (zh-CN), a static site built with Astro 7 and deployed to GitHub Pages under the base path `/blog-docs`. Migrated from VuePress; article sources in `docs/posts` were kept as they were.

## Commands

- `npm run dev` — dev server on port 9527 (`/` redirects to `/blog-docs/`). Search needs a build.
- `npm run build` — validates taxonomy, subsets fonts, bundles the admin app, builds to `dist/`, then runs Pagefind
- `npm run preview` — serve `dist/`
- `npm run check` — type-check `.astro` and `.ts` files
- `npm run new` / `npm run new:paper` — scaffold a post from `scripts/templates/`
- `npm run validate` — every category/tag used by a post must have a definition file
- `node scripts/check-contrast.mjs` — checks text contrast for 125,000 colour settings (about 4 seconds)

Requires Node >= 22.23.4 (Astro 7).

## Content

- Posts: `docs/posts/**/*.md`; directories starting with `_` are definitions, not posts. `README.md` maps to a directory URL.
- `src/lib/posts-loader.ts` is a custom content loader. It runs each body through `src/lib/vuepress-compat.ts`, which converts the VuePress syntax used by older posts (`:::` containers, `CodeGroup`, `Badge`, `cardList`, emoji shortcodes) to standard Markdown/HTML.
- `src/lib/rehype-posts.mjs` post-processes HTML: base path, image dimensions, external links, table wrappers.
- Frontmatter dates have no timezone. They are stored as UTC wall-clock values; format them with `formatDate`, never with local-time methods.
- A post with a `paper` field, or under `ai/`, counts as research and appears in the "论文笔记" section of the homepage.

- `docs/log/*.md` are short journal entries (`log` collection) and `docs/voyage.yml` lists cities (`places` collection). Read both only through `getVoyage()` in `src/lib/voyage.ts`, which filters drafts and merges them: a city in a log entry counts as a visit. Keep `docs/log/.gitkeep`; `astro.config.mjs` reads that directory.
- In dev, `getVoyage()` returns `src/lib/voyage-sample.ts` while there is no real content. In production, an empty log means no nav item, `noindex` and no sitemap entry. The chart is always listed; with no stops it centres on the visitor.
- `docs/site.yml` (site name, homepage texts, nav, footer links, page titles and intros, default look, feature switches) and `docs/profile.yml` (the `/me/` page) are the only places for this text. Read them through `src/lib/site.ts`, which fills gaps and drops half-filled entries: `site`, `nav`, `pageText(name)`, `features`, `profile`. Text is `{ zh, en }`; an empty `en` falls back to `zh` (`src/lib/words.ts`).
- `docs/about.md` and `docs/about.en.md` are the about page (`src/pages/about/index.astro`). They are plain Markdown and do not go through the posts loader. Keep the two in step.
- `draft: true` hides a post from production builds; `getPosts()` in `src/lib/posts.ts` is the single filter, so always read posts through it. Commits that touch a draft are left out of the timeline.

## Languages

Pages have one URL. Both languages are in the HTML and CSS hides one by `html[data-lang]`; `src/scripts/lang.ts` switches.

- In components write `<T zh="…" en="…" />`; for attributes spread `{...both({ 'aria-label': [zh, en] })}` from `src/lib/i18n.ts`; in scripts use `say(zh, en)` with `onLanguage()`, or `words(zh, en)` for text that stays in the page. Pass `titleEn` to `Base` and `en` to `PageHead`.
- `T` marks the English copy `data-pagefind-ignore`, so the search index stays Chinese only.
- Categories and tags have `nameEn`/`descriptionEn` in their definition files. Post titles and excerpts come from `titleEn`/`descriptionEn` in the frontmatter, then `docs/en.yml`, then the Chinese original. Do not add them to old posts: that would change their "last updated" date. Post bodies are not translated.

## Admin

`/admin/` is Sveltia CMS (pinned version, self-hosted), configured in `src/admin/`.

- `scripts/build-admin.mjs` bundles it with Vite into `public/admin`, which is git-ignored and regenerated on dev/build when its sources change. It is not an Astro page because dev-server reloads could interrupt a save in local-repository mode.
- `src/admin/config.ts` holds the forms. Keep its fields in sync with `src/content.config.ts`; unknown frontmatter keys are preserved on save.
- `src/admin/forms.ts` (styles in `forms.css`) has the custom fields for `site.yml`, `profile.yml` and `en.yml`: `panel`, `picture`, `words` (a zh/en pair), `rows` (sortable list), `texts` and `translations`. On save the CMS sorts the keys of an edited custom field alphabetically; comments at the top of the file stay.
- `src/admin/theme.css` restyles the CMS with the site's tokens and lays out the editor. Its selectors depend on CMS class names; check them after upgrading `@sveltia/cms`. Never set `display` on a field group without excluding `[hidden]`, which marks inactive tabs, and keep the preview pane's toolbar on phones, which holds the only button back to the editor.
- `src/admin/preview.ts` renders posts and the about page with the site's own CSS. `render.ts` mirrors the Markdown plugins in `astro.config.mjs`; change both together.
- `src/admin/editor/` is the WYSIWYG body editor (Milkdown Crepe, pinned), registered as the `document` widget and loaded on demand. Files stay Markdown: `preserveSource` keeps unedited blocks byte for byte. `syntax.ts` maps the VuePress containers, `CodeGroup` and `<!-- more -->` to editor nodes, `nodes.ts` holds those nodes, and `field.ts` syncs with the CMS draft.
- When a post opens, `field.ts` rewrites it in full and compares the rendered HTML with the original; if they differ, the post opens as source instead of losing content. Every node built in `syntax.ts` needs a `position` that covers its whole source, or the editor silently rewrites the entire post.
- After changing the editor or upgrading `@milkdown/*`, open every post in `docs/posts` and check that an edit to one block leaves the rest of the file unchanged. `editor.css` depends on Crepe class names.
- `scripts/cms-patch.mjs` patches the CMS source with regular expressions, each of which must match exactly once; the build prints a warning otherwise, so check it after upgrading `@sveltia/cms`. `scripts/cms-words.mjs` rewrites the Chinese interface text (for example 条目 → 内容) and warns about keys that no longer exist.
- Some patches call `globalThis.cmsHooks`, defined in `src/admin/hooks.ts`: the draft being edited, all entries, folder names, and what the slug check should skip. `open()` receives `null` when a draft closes. An error thrown in a hook takes down the whole CMS.
- `src/admin/address.ts` is the URL field shown under the title of a new post. It writes to the draft's slug, not to the frontmatter: `address` must never be saved to a file.
- `src/admin/publish.ts` wraps `window.fetch` to read the commit id from the CMS's GraphQL commit, then follows that commit through Actions and Pages. The GitHub token is only sent to `api.github.com` (`data.ts`).
- The overview page (`overview.ts`) is the landing page, and unknown addresses go there too (`start.ts`). It lists unsaved drafts straight from the CMS's IndexedDB backups, read only.
- `render.ts` (Markdown and KaTeX) and the editor load on demand. Import them with `import()` only; a static import from the entry adds about 600 KB to the first load.
- `src/admin/place/` holds the `place`, `sea` and `voyage` widgets. `cities.json` is loaded on demand; its sources and licences are in `SOURCES.md` next to it (ODbL, so keep the attribution). City names there use the sans font, because the serif subset lacks many of their characters.
- `src/pages/admin/overview.json.ts` feeds the overview page and the guard that blocks renaming a category or tag in use.
- The CMS keeps the GitHub token in `localStorage` under `sveltia-cms.user`, and the blog shares that origin. Do not add third-party scripts to the site; fetching JSON is fine. A browser with that key is the owner's and is left out of the visit count (`src/scripts/site.ts`).

## URLs

Old URLs must keep working, because Waline comments and page views are keyed by path. `build.format: 'preserve'` gives `posts/a.md` → `/posts/a.html` and `posts/x/README.md` → `/posts/x/`. Two routes handle this: `src/pages/posts/[...slug].astro` and `src/pages/posts/[...dir]/index.astro`; both render `src/components/PostPage.astro`. Always build links with `withBase()`.

## Design

The theme is a nautical chart drawn like gold ink on indigo-dyed paper (磁青纸泥金): moon-white paper above the waterline, deep indigo below it. "Depth" (水深) is a post's word count / 100, in metres, shown with `Sounding.astro`.

- Every colour in `tokens.css` is derived from six variables: `--hue`, `--dye`, `--gilt`, `--shine` (chosen by the reader) and `--dim`, `--warm` (set from the height of the sun). Never write a literal hue in a component. After changing a token or the ranges in `src/lib/palette.mjs`, run the contrast check.
- `src/lib/look-boot.js` is inlined in `<head>` (minified by `look-inline.ts`, types in `look-state.ts`) so the first paint has the right colours. It creates `window.look`, stores settings under `chenqian.look` and the place under `chenqian.place`, and fires a `look` event on `window` after each change. Canvases listen for it and read colours again (`src/scripts/paint.ts`).
- `src/scripts/look.ts` runs the clock, the day/night sweep and the IP lookup; `heaven.ts` draws the homepage sky; `LookPanel.astro` and `console.ts` are the settings panel. The sun formula in `look-boot.js` duplicates `src/lib/geo.ts`; change both together.
- Tokens and `@font-face` rules are in `src/styles/tokens.css`, shared by the site and the admin. `--mark` (matt gold) is the only accent colour; use it for lines, numbers and marks, never for large fills.
- `.sea-zone` switches a section to light-on-dark tokens in both themes. Adjacent zones overlap by 1px (`global.css`) so fractional pixel ratios show no seam.
- `src/lib/chart.ts` generates the contour art at build time from a seed (title for terrain, category for dye). `createPlate()` feeds `Plate.astro`, the share images and the admin preview.
- `PageHead.astro` is the dark header of every inner page, `Volume.astro` the book cover on the homepage, `DepthProfile.astro` the depth chart on `/article/`.
- `src/scripts/globe.ts` draws the world on canvas for `/atlas/` and the admin: a globe that unrolls into a flat chart. It reads colours from the canvas element's CSS variables, so the canvas needs `.sea-zone`. It draws the 110m coastline while moving and the 50m one at rest. Depth contours appear only around visited cities (or around the visitor when there are none), and there are deliberately no national borders. `src/lib/geo.ts` has the astronomy (moon phase, night side, zenith) and must stay free of Astro imports.
- Code blocks use Shiki's `css-variables` theme; the colours are the `--astro-code-*` tokens.
- Latin text is Source Serif 4 and Source Sans 3. `scripts/subset-fonts.mjs` subsets them, and Noto Serif SC to the characters used in headings, `docs/about.md` and `src/` (comments excluded). Noto Serif SC is split into `song-common` (every page), `song-posts` (section headings), `song-stars` (star names) and `song-rest`, and browsers download only the parts a page uses. The output, `public/fonts` and `src/styles/song.css`, is git-ignored and regenerated on dev/build.

## Sea, ship and visitors

- `src/scripts/sea.ts` animates the waterline and floats the ship for the homepage and `/me/`; `ship.ts` draws the ship on canvas (sails fill with the wind, lanterns light at night); `weather.ts` gets the visitor's weather and draws clouds, rain, snow and fog; `sound.ts` synthesises the sea with WebAudio and is off by default.
- `/me/` (`src/pages/me/index.astro`, `src/scripts/me.ts`): the anchor chain runs down the page and a lantern on it reads the depth, which ends at the total of all posts. `deep.ts` draws the light shafts, marine snow, fish, jellyfish and whale.
- Visits: `src/lib/tally.ts` uses Waline's counters as storage, with the keys `visit/region/<code>`, `visit/day/<date>` (Beijing time) and `visit/hour/<0-23>`. `countVisit()` in `pageviews.ts` adds one to each, once per browser per day. The three are never combined, so a visit cannot be traced to a person; keep it that way. Region codes and coordinates are in `src/data/regions.json`.
- `/visits/` (`visits.ts`), the homepage globe (`berth.ts`) and the admin overview read these counts. In dev, `visits-sample.ts` stands in while there are none.
- To test writing, serve `dist/` with the Waline URL replaced by a local fake server. Localhost never writes to the real one.
- `ArchiveTabs.astro` links the archive pages (posts, categories, tags, timeline, isles, stars).

## Isles and water (WebGL2)

- `src/scripts/gl.ts` is the thin WebGL layer shared by everything that draws with WebGL. `program()` compiles in the background; `await settled(...)` waits without blocking the page and throws on errors. `pacer()` lowers the resolution when frames are slow. There is no 3D library; keep it that way.
- `/isles/` turns every post into an island: height from depth, tower storeys from reading time, neighbours from category. `src/lib/isles.ts` lays them out at build time; `src/scripts/isles/` builds and sails it: `land.ts` (terrain, buildings), `junk.ts` (the ship), `shaders.ts`, `scene.ts` (render passes), `sail.ts` (helm, camera, chart, labels, landfall card).
- `/isles/#<encodeURIComponent(post.id)>` sails straight to a post; `PostPage.astro` links to it. Visited islands are in `localStorage` `chenqian.isles`, the ship's position in `sessionStorage` `chenqian.berth`.
- Without WebGL2 the page shows only the register of islands, which is plain HTML and always present. With reduced motion there is no opening flight.
- `src/scripts/pool.ts` is the homepage water: ripples, refraction, caustics and night glow over a texture drawn from the hero's own title and contours. It sets `data-wet` on the hero, which hides the static underwater copy. Without WebGL2 or with reduced motion the static version stays, so keep both looking right.
- Shaders take their colours from the CSS variables through `readInks()` and `rgb()`; the light comes from `gladeNow()` in `heaven.ts` on the homepage.
- In dev, `window.isles` and `window.pool` expose the ship, camera and `drop()`. Animation frames stop in a hidden browser pane, so a frozen chart there is not a bug.

## Stars, gilt plates and page transitions

- `/stars/` is the real sky. `src/scripts/stars/`: `catalogue.ts` (loads the star data), `dome.ts` and `shaders.ts` (drawing), `gaze.ts` (camera, time, flight, labels, card), `strings.ts` (plucked strings, WebAudio), `lore.ts` (one line for each constellation). The sky has the 28 mansions and the other traditional Chinese figures; the data and its licences are listed in `src/admin/place/SOURCES.md`.
- Each post is a "guest star" (客星) at the point overhead when it was written, seen from 35°N 120°E at UTC+8. `src/lib/stars.ts` computes them at build time, including the lunar date and the mansion. `Finder.astro` draws the small finder chart used in the register on `/stars/` and at the end of each post.
- `/stars/#<encodeURIComponent(post.id)>` flies to a post. Seen stars are in `localStorage` `chenqian.stars`, the last one visited in `sessionStorage` `chenqian.star`. Labels keep clear of any element with `data-block`.
- `src/scripts/gilt.ts` turns every `Plate.astro` into layered relief: it draws the SVG contours into two textures and lights them. All plates share one offscreen WebGL canvas. Page heads and the large cover start by themselves, other plates on hover. Without WebGL2 or with reduced motion the SVG stays, so keep both looking right.
- `src/lib/passage.js` runs the page transitions (cross-document View Transitions). It is inlined in `<head>` and picks a direction from the two addresses. `data-pair` marks a block whose cover and title grow into the next page's head. Styles are in `global.css`; browsers without support just load the page.
- `Base.astro` lets the browser prefetch links the reader is about to open (Speculation Rules), except `/admin/`. It must stay `prefetch`: `prerender` would run scripts and count views of pages nobody opened.
- In dev, `window.stars` exposes the camera, `travel()` and `setChart()`. A hidden browser pane skips transitions and slows animation, so test both in a visible window or headless Chrome.
- Do not run `npm run build` and `npm run check` at the same time: both write `node_modules/.astro/data-store.json`.

## First load

Most readers reach GitHub Pages over a slow connection, so every extra round trip counts. Keep these in place:

- Styles are inlined in every page (`inlineStylesheets: 'always'`). KaTeX's stylesheet is linked only from posts with formulas, and Waline's is loaded with the comments.
- `src/lib/head-start.mjs` runs after the build and writes a `modulepreload` for every script a page needs, including the static imports of its imports. Dynamic imports are left out unless listed in `EARLY`.
- `Base.astro` preloads `song-common`; pass `fonts` for the other parts a page needs at once. `/stars/` also preloads its star data.
- Anything below the first screen (the homepage globe, visitor data, comments) is imported when the reader scrolls near it. Before adding a static import to a page script, check its size.
- Text drawn on a canvas must be drawn again when fonts arrive: use `onFonts()` in `src/scripts/paint.ts`, not `document.fonts.ready` alone.

## Integrations

- Visitor location: ipwho.is, then geojs.io and ip.sb, called from the browser at most once a day without credentials or referrer (`src/scripts/look.ts`). Readers can turn it off; the time zone is used instead.
- Weather: Open-Meteo, called from the browser with coordinates rounded to one decimal, only when location is on. Update the privacy text in both about files when any of these requests change.
- Comments and page views: Waline (`src/scripts/comments.ts`, `src/scripts/pageviews.ts`). Localhost only reads counts.
- Search: Pagefind with a custom dialog (`src/components/SearchDialog.astro`). Queries are segmented with `Intl.Segmenter`.
- Timeline and "last updated" dates come from git history at build time (`src/lib/history.ts`), so CI checks out with `fetch-depth: 0`.
- `public/service-worker.js` removes the old VuePress PWA cache from returning visitors' browsers. Keep it.
- `public/.nojekyll` is required, or GitHub Pages drops the `_astro` directory.

## Code Style

`.prettierrc.json`: no semicolons, single quotes, 2-space indent, no trailing commas, LF.
