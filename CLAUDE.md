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

Requires Node >= 22.23.4 (Astro 7).

## Content

- Posts: `docs/posts/**/*.md`; directories starting with `_` are definitions, not posts. `README.md` maps to a directory URL.
- `src/lib/posts-loader.ts` is a custom content loader. It runs each body through `src/lib/vuepress-compat.ts`, which converts the VuePress syntax used by older posts (`:::` containers, `CodeGroup`, `Badge`, `cardList`, emoji shortcodes) to standard Markdown/HTML.
- `src/lib/rehype-posts.mjs` post-processes HTML: base path, image dimensions, external links, table wrappers.
- Frontmatter dates have no timezone. They are stored as UTC wall-clock values; format them with `formatDate`, never with local-time methods.
- A post with a `paper` field, or under `ai/`, counts as research and appears in the "论文笔记" section of the homepage.

- `docs/about.md` is the about page (`src/pages/about/index.astro`). It is plain Markdown and does not go through the posts loader.
- `draft: true` hides a post from production builds; `getPosts()` in `src/lib/posts.ts` is the single filter, so always read posts through it. Commits that touch a draft are left out of the timeline.

## Admin

`/admin/` is Sveltia CMS (pinned version, self-hosted), configured in `src/admin/`.

- `scripts/build-admin.mjs` bundles it with Vite into `public/admin`, which is git-ignored and regenerated on dev/build when its sources change. It is not an Astro page because dev-server reloads could interrupt a save in local-repository mode.
- `src/admin/config.ts` holds the forms. Keep its fields in sync with `src/content.config.ts`; unknown frontmatter keys are preserved on save.
- `src/admin/theme.css` restyles the CMS with the site's tokens and lays out the editor. Its selectors depend on CMS class names; check them after upgrading `@sveltia/cms`. Never set `display` on a field group without excluding `[hidden]`, which marks inactive tabs, and keep the preview pane's toolbar on phones, which holds the only button back to the editor.
- `src/admin/preview.ts` renders posts and the about page with the site's own CSS. `render.ts` mirrors the Markdown plugins in `astro.config.mjs`; change both together.
- `scripts/cms-patch.mjs` patches one condition in the CMS so the root folder lists every post. Check it after upgrading `@sveltia/cms`; the build prints a warning if it no longer applies.
- `src/pages/admin/overview.json.ts` feeds the overview page and the guard that blocks renaming a category or tag in use.
- The CMS keeps the GitHub token in `localStorage` under `sveltia-cms.user`. The blog shares that origin, so `src/scripts/site.ts` skips the third-party ClustrMaps script when the key exists. Do not add other third-party scripts without the same check.

## URLs

Old URLs must keep working, because Waline comments and page views are keyed by path. `build.format: 'preserve'` gives `posts/a.md` → `/posts/a.html` and `posts/x/README.md` → `/posts/x/`. Two routes handle this: `src/pages/posts/[...slug].astro` and `src/pages/posts/[...dir]/index.astro`; both render `src/components/PostPage.astro`. Always build links with `withBase()`.

## Design

The theme is a nautical chart drawn like gold ink on indigo-dyed paper (磁青纸泥金): moon-white paper above the waterline, deep indigo below it. "Depth" (水深) is a post's word count / 100, in metres, shown with `Sounding.astro`.

- Tokens and `@font-face` rules are in `src/styles/tokens.css`, shared by the site and the admin. `--mark` (matt gold) is the only accent colour; use it for lines, numbers and marks, never for large fills.
- `.sea-zone` switches a section to light-on-dark tokens in both themes. Adjacent zones overlap by 1px (`global.css`) so fractional pixel ratios show no seam.
- `src/lib/chart.ts` generates the contour art at build time from a seed (title for terrain, category for dye). `createPlate()` feeds `Plate.astro`, the share images and the admin preview.
- `PageHead.astro` is the dark header of every inner page, `Volume.astro` the book cover on the homepage, `DepthProfile.astro` the depth chart on `/article/`.
- Code blocks use Shiki's `css-variables` theme; the colours are the `--astro-code-*` tokens.
- Latin text is Source Serif 4 and Source Sans 3. `scripts/subset-fonts.mjs` subsets them, and Noto Serif SC to the characters used in headings, `docs/about.md` and `src/`. The output `public/fonts` is git-ignored and regenerated on dev/build.

## Integrations

- Comments and page views: Waline (`src/scripts/post.ts`, `src/scripts/pageviews.ts`). Localhost only reads counts.
- Search: Pagefind with a custom dialog (`src/components/SearchDialog.astro`). Queries are segmented with `Intl.Segmenter`.
- Timeline and "last updated" dates come from git history at build time (`src/lib/history.ts`), so CI checks out with `fetch-depth: 0`.
- `public/service-worker.js` removes the old VuePress PWA cache from returning visitors' browsers. Keep it.
- `public/.nojekyll` is required, or GitHub Pages drops the `_astro` directory.

## Code Style

`.prettierrc.json`: no semicolons, single quotes, 2-space indent, no trailing commas, LF.
