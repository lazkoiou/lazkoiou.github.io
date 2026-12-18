# Writing a blog post

Every post belongs to a **series** and lives in that series' folder:

```
src/content/blog/
  001_playwright-from-zero/
    20261001_setup.md                  → /blog/playwright-from-zero/setup/
    20261008_locators.md               → /blog/playwright-from-zero/locators/
  002_test-architecture-page-object-model-pom/
    20261217_page-object-model.md
  003_automation-testing-principles/
    20260920_test-code-is-production-code.md
```

- **Folder:** `<NNN>_<series-folder>`. `NNN` (001, 002, …) sets the order of series on the blog page. `<series-folder>` is the series name in lowercase, with every run of other characters replaced by a dash: `Test Architecture - Page Object Model (POM)` → `test-architecture-page-object-model-pom`.
- **File:** `<YYYYMMDD>_<slug>.md`. The date must equal the post's `date` field, and it sets the chapter order: older chapters come first.
- **URL:** both prefixes are dropped, so the URL is `/blog/<series-folder>/<slug>/`.

## 1. Create the file

Pick the series folder (or create the next `NNN_` folder for a new series), name the file after today's date, and start with this frontmatter:

```md
---
title: "Why I stopped using sleep() in tests"
description: "One sentence shown on the blog list and in search results."
date: 2026-11-04
series: "Automation testing principles"
draft: true
---

Your intro paragraph.

## A section heading

Text, lists, links, images and code blocks all work.
```

## Frontmatter fields

| Field | Required | Notes |
|---|---|---|
| `title` | yes | Shown as the post heading. |
| `description` | yes | Shown on cards and in the page meta. |
| `date` | yes | `YYYY-MM-DD`. Must match the file's `YYYYMMDD_` prefix. Sorts the post list (newest first) and the chapters of a series (oldest first). |
| `draft` | no | `true` hides the post from the site. Remove it or set `false` to publish. |
| `series` | yes | The series the post belongs to, such as `"Playwright from zero"`. Must match the folder name without its `NNN_` prefix (see above). |

## 2. Writing the body

- `##` and `###` headings automatically build the table of contents on the post page.
- Code blocks take a language, such as ` ```ts `, and get syntax highlighting in both light and dark themes.
- Images go in `public/`, for example `public/images/report.png`, and are referenced as `![Alt text](/images/report.png)`.

## 3. Series and chapters

Give every chapter the same `series` string and keep them in the same folder. Chapter numbers come from the date prefixes, so a new chapter dated later than the others becomes the next chapter. The series box, previous/next links and the `/blog/series/<series-folder>` page are generated for you. A one-post series is fine: start a new folder whenever a topic doesn't fit an existing series.

To reorder series, renumber the `NNN_` folder prefixes. To reorder chapters, change the post's `date` and its file prefix together. Neither changes any URL.

The build checks the layout and fails with a clear message if:

- a post isn't in a `<NNN>_<series-folder>/` folder that matches its `series`;
- a file name doesn't start with `YYYYMMDD_`, or the prefix doesn't match `date`;
- a post is nested deeper than one folder, or sits directly in `src/content/blog/`;
- two series use the same `NNN_` prefix;
- a series folder is named `series` or `page` (those URLs are taken).

When linking to another post, use its URL with a trailing slash, for example `[part 2](/blog/playwright-from-zero/locators/)`. Moving a post to another series, or renaming its slug, changes its URL, so update links to it.

## 4. Preview locally

```bash
npm run dev
```

Open http://localhost:4321/blog. Drafts show up here, but not in the production build (`npm run build`) or on the live site.

## 5. Publish

1. Remove the `draft: true` line from the post's frontmatter.
2. If the post is listed in the blog's "Coming next…" panel, remove its entry from `src/data/upcoming.ts` in the same change. The entry's title is the planned name, so it may not match the final post title exactly.
3. Commit and push. The GitHub Actions workflow rebuilds and deploys the site.

When Claude Code writes a post, it saves it as a draft and then asks whether to publish it.

## Notes

- The posts currently in `src/content/blog/` started as template samples. Replace or delete them with your own writing.
- Keep only posts in `src/content/blog/`. Every `.md` file there must have valid frontmatter, or the build fails. That's why this guide lives at the project root.
- Claude Code follows the same rules through the project skill in `.claude/skills/blog-post/SKILL.md`. Update both when the rules change.
