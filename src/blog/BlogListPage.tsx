import { useState } from 'react';
import { POSTS } from './posts';

const categories = ['All', ...new Set(POSTS.map((post) => post.category))];

export default function BlogListPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');

  const needle = query.trim().toLowerCase();
  const shown = POSTS.filter(
    (post) =>
      (category === 'All' || post.category === category) &&
      [post.title, post.category, post.content].some((text) => text.toLowerCase().includes(needle)),
  );

  return (
    <main id="content" className="shell min-h-screen pb-20 pt-36 md:pt-44">
      <h1 className="heading">Letters on Code</h1>
      <p className="mt-4 max-w-[46ch] text-xl leading-normal text-muted">Notes on software engineering, product architecture and AI.</p>

      <div className="mt-14 flex flex-col gap-6 border-b border-line pb-5 md:flex-row md:items-center md:justify-between">
        <div className="-ml-3 flex flex-wrap gap-1" role="group" aria-label="Filter by category">
          {categories.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={category === name}
              onClick={() => setCategory(name)}
              className="min-h-11 px-3 font-medium text-muted transition-colors hover:text-ink aria-pressed:text-ink aria-pressed:underline aria-pressed:decoration-accent aria-pressed:decoration-2 aria-pressed:underline-offset-8"
            >
              {name}
            </button>
          ))}
        </div>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search posts" aria-label="Search posts" className="field md:max-w-xs" />
      </div>

      {shown.length > 0 ? (
        <ul>
          {shown.map((post) => (
            <li key={post.slug} className="group relative grid gap-3 border-b border-line py-10 md:grid-cols-[14rem_1fr] md:gap-12">
              <div>
                <p className="meta">{post.date}</p>
                <p className="meta">{post.read_time.toLowerCase()}</p>
              </div>
              <div>
                <h2 className="max-w-[32ch] text-2xl font-semibold leading-tight tracking-tight md:text-[1.75rem]">
                  <a href={`/blog/${post.slug}`} className="transition-colors after:absolute after:inset-0 group-hover:text-accent">{post.title}</a>
                </h2>
                <p className="mt-3 max-w-[56ch] text-lg text-muted">{post.excerpt}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-20 text-xl text-muted">
          No posts found.{' '}
          <button type="button" className="link" onClick={() => { setQuery(''); setCategory('All'); }}>Clear filters</button>
        </p>
      )}
    </main>
  );
}
