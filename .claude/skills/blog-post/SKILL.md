---
name: blog-post
description: Write, move or edit a blog post in this portfolio (Astro content collection in src/content/blog). Use whenever the task creates a post, adds a chapter to a series, starts a new series, reorders or renames posts or series, or changes the blog's content rules.
---

# Blog posts in this project

`BLOGGING.md` at the repo root is the human guide. This skill holds the same rules for Claude; if you change the rules, update both.

## Layout: every post belongs to a series

```
src/content/blog/<NNN>_<series-folder>/<YYYYMMDD>_<slug>.md   →   /blog/<series-folder>/<slug>/
```

- **`NNN_`** (001, 002, …) orders the series on the blog page. Each number belongs to one series. A new series takes the next free number.
- **`<series-folder>`** is `slugify(series)` from `src/lib/blog.ts`: lowercase, every run of characters outside `[a-z0-9]` becomes `-`, leading/trailing dashes trimmed. Example: `Test Architecture - Page Object Model (POM)` → `test-architecture-page-object-model-pom`.
- **`YYYYMMDD_`** must equal the frontmatter `date`. Chapters are ordered by it, oldest first, and the chapter number (Ch. 1, 2, …) is the post's position. There is no `order` field.
- **`<slug>`** is short and descriptive (`setup`, `locators`). Don't repeat the series name or a chapter number in it.
- The blog list shows 10 posts per page (`PAGE_SIZE` in `src/lib/blog.ts`): page 1 is `/blog/`, later pages `/blog/page/<n>/`. There are no tags.
- Both prefixes are dropped from the URL (`generateId` in `src/content.config.ts`), so reordering series or chapters never changes a URL. Changing `<series-folder>` or `<slug>` does.
- Posts are exactly one folder deep. Nothing sits directly in `src/content/blog/`.
- A one-post series is fine. Start a new folder when a topic doesn't fit an existing series; don't force it into one.
- Before choosing, run `ls src/content/blog/` and reuse the exact `series` string from a sibling post.

## Frontmatter

```md
---
title: "Playwright from zero, part 3: assertions that wait"
description: "One sentence for the blog list and search results."
date: 2026-12-17
series: "Playwright from zero"
draft: true
---
```

- Required: `title`, `description`, `date`, `series`. Schema: `src/content.config.ts`.
- Use today's date for a new post, and name the file to match.
- A new chapter must be dated later than the series' existing chapters, or it will be numbered before them.
- When publishing a post listed in the "Coming next…" panel (`src/data/upcoming.ts`), remove that entry. Add planned posts there when the user announces them.
- New posts start with `draft: true` unless the user asks to publish. Drafts show in `npm run dev` but are left out of the production build and the chapter numbering.

## Build-time checks

`validate()` in `src/lib/blog.ts` fails the build if a post:

- isn't in a `<NNN>_<series-folder>/` folder matching its `series`;
- has no `YYYYMMDD_` file prefix, or a prefix that doesn't match `date`;
- isn't exactly one folder deep;
- uses an `NNN_` already taken by another series;
- is in a series folder named `series` or `page`, which are reserved by `/blog/series/` and `/blog/page/`.

Fix the content rather than loosening the check.

## Links

- Link to posts by URL with a trailing slash, without prefixes: `/blog/playwright-from-zero/locators/`.
- Link to project demos at `/projects/<id>`, with the `id` from `src/data/demos.ts`. Use the demo's current `title` as link text.
- After moving a post to another series or renaming its slug, grep for the old URL (`grep -rn "/blog/<old>/" src BLOGGING.md README.md`) and update every link.
- When a post moves series, rewrite references to the old series in its title and body ("part 2", "in the previous chapter") as links.

## Writing style (match the existing posts)

- Open with a short paragraph stating the problem the post solves, then use `##` sections. `##` and `###` headings build the table of contents.
- Practical and compact: real code in ` ```ts ` blocks, Playwright with TypeScript, role/label locators, web-first assertions, no `waitForTimeout`.
- Reuse the demos' example app where it fits (login with `qa@example.com`, the shop and cart, the Notes API) so posts and demos tell one story.
- End with a short `## Takeaway`, or `## What's next` inside a series, linking a relevant demo when there is one.
- Prefer one clear recommendation over a survey of options. Keep each post on one idea and cut sections it doesn't need.

## Verify

Run `npx astro build` and confirm it completes. Production builds skip drafts. To see a draft, run `npm run dev` and open `/blog/<series-folder>/<slug>/`.
