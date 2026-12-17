import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'blog'>;

export const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export const formatDate = (d: Date) =>
  d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// Top-level blog routes that a series folder must not shadow.
const RESERVED = new Set(['series', 'page']);

/** Posts per page on the blog list. */
export const PAGE_SIZE = 10;

/** URL of a blog list page: page 1 is /blog/, the rest /blog/page/<n>/. */
export const blogPageUrl = (n: number) => (n === 1 ? '/blog/' : `/blog/page/${n}/`);

/** Number of blog list pages; at least 1, so an empty blog still has a page. */
export const pageCount = (posts: Post[]) => Math.max(1, Math.ceil(posts.length / PAGE_SIZE));

/** The posts shown on page n (1-based). */
export const pagePosts = (posts: Post[], n: number) => posts.slice((n - 1) * PAGE_SIZE, n * PAGE_SIZE);

// <NNN>_<series-folder>/<YYYYMMDD>_<slug>.md
const LAYOUT = /(?:^|\/)(\d{3})_([^/]+)\/(\d{8})_([^/]+)\.md$/;

/** Prefixes parsed from the file path; undefined if the file doesn't follow the layout. */
function parsePath(p: Post) {
  const m = LAYOUT.exec(p.filePath ?? '');
  return m ? { seriesOrder: Number(m[1]), folder: m[2], datePrefix: m[3], slug: m[4] } : undefined;
}

const ymd = (d: Date) => d.toISOString().slice(0, 10).replaceAll('-', '');

/** File path order: series by NNN_, chapters by YYYYMMDD_ (then slug). */
const pathKey = (p: Post) => p.filePath ?? p.id;

/**
 * Enforces the content layout and fails the build with a clear message
 * instead of producing broken URLs or a wrong chapter order:
 *   <NNN>_<slugify(series)>/<YYYYMMDD>_<slug>.md, with YYYYMMDD equal to `date`
 *   and each NNN used by one series only.
 */
function validate(posts: Post[]) {
  const errors: string[] = [];
  const seriesByOrder = new Map<number, string>();
  for (const p of posts) {
    const file = p.filePath ?? p.id;
    const folder = slugify(p.data.series);
    const date = ymd(p.data.date);
    const parsed = parsePath(p);
    if (!parsed) {
      errors.push(`${file}: expected <NNN>_${folder}/${date}_<slug>.md, one folder deep`);
      continue;
    }
    if (parsed.folder !== folder)
      errors.push(`${file}: series "${p.data.series}" belongs in a folder named <NNN>_${folder}/`);
    if (RESERVED.has(folder)) errors.push(`${file}: series folder "${folder}" clashes with /blog/${folder}/`);
    if (parsed.datePrefix !== date)
      errors.push(`${file}: date prefix ${parsed.datePrefix} doesn't match frontmatter date ${date}`);
    const other = seriesByOrder.get(parsed.seriesOrder);
    if (other && other !== p.data.series)
      errors.push(`${file}: series prefix ${String(parsed.seriesOrder).padStart(3, '0')}_ is already used by "${other}"`);
    seriesByOrder.set(parsed.seriesOrder, p.data.series);
  }
  if (errors.length) throw new Error(`Invalid blog content:\n  - ${errors.join('\n  - ')}`);
}

// Chapter numbers (1-based position in the series), filled by getPosts().
const chapterNumbers = new Map<string, number>();

/** Chapter number of a post within its series, among published posts. */
export const chapter = (p: Post) => chapterNumbers.get(p.id) ?? 0;

/** All published posts, newest first. Drafts are visible only in `astro dev`. */
export async function getPosts(): Promise<Post[]> {
  validate(await getCollection('blog'));
  const posts = await getCollection('blog', ({ data }) => (import.meta.env.PROD ? !data.draft : true));
  for (const s of allSeries(posts)) seriesChapters(posts, s).forEach((p, i) => chapterNumbers.set(p.id, i + 1));
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/** Chapters of one series, in reading order. */
export const seriesChapters = (posts: Post[], series: string) =>
  posts
    .filter((p) => p.data.series === series)
    .sort((a, b) => pathKey(a).localeCompare(pathKey(b)));

/** Series names, in the order of their NNN_ folder prefix. */
export const allSeries = (posts: Post[]) =>
  [...new Set([...posts].sort((a, b) => pathKey(a).localeCompare(pathKey(b))).map((p) => p.data.series))];

