// Posts shown in the blog's "Coming next…" panel. Remove an entry once the post is published.
export interface UpcomingPost {
  title: string;
  /** Series the post will join; shown under the title. */
  series?: string;
}

export const upcoming: UpcomingPost[] = [
  { title: 'Page Object Manager', series: 'Test Architecture - Page Object Model (POM)' },
  { title: 'Expanding POM with components', series: 'Test Architecture - Page Object Model (POM)' },
];
