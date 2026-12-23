import { Pencil, Trash2 } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { usePageMeta } from '../lib/usePageMeta';
import { blogAdmin, BUILT_IN, excerptOf, fetchPosts, type Post } from './posts';

const SignIn = lazy(() => import('./BlogEditor').then((m) => ({ default: m.SignIn })));
const PostEditor = lazy(() => import('./BlogEditor').then((m) => ({ default: m.PostEditor })));

const TAPS_TO_WRITE = 3;

export default function BlogListPage() {
  const [posts, setPosts] = useState(BUILT_IN);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');

  // Writing tools stay hidden until Shift+D, or three quick taps on the word "Code".
  const [writing, setWriting] = useState(false);
  const [password, setPassword] = useState('');
  const [dialog, setDialog] = useState<'signin' | 'editor' | null>(null);
  const [editing, setEditing] = useState<Post | null>(null);
  const taps = useRef({ count: 0, last: 0 });

  usePageMeta('Blog | Sumedh Bajracharya', 'Notes on software engineering, product architecture and AI by Sumedh Bajracharya.');

  const refresh = useCallback(() => {
    void fetchPosts().then(setPosts);
  }, []);
  useEffect(refresh, [refresh]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLElement && event.target.closest('input, textarea, select');
      if (!typing && event.shiftKey && event.key.toLowerCase() === 'd') setWriting((on) => !on);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onTap = () => {
    const now = Date.now();
    taps.current = { count: now - taps.current.last < 1000 ? taps.current.count + 1 : 1, last: now };
    if (taps.current.count < TAPS_TO_WRITE) return;
    taps.current.count = 0;
    setWriting((on) => !on);
  };

  const edit = (post: Post | null) => {
    setEditing(post);
    setDialog('editor');
  };

  const remove = async (id: number) => {
    if (!window.confirm("Delete this post? You can't undo this.")) return;
    try {
      await blogAdmin(password, { action: 'delete', id });
      setPosts((all) => all.filter((post) => post.id !== id));
    } catch (error) {
      console.error('Blog delete error:', error);
      window.alert(`Couldn't delete: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
  };

  const categories = ['All', ...new Set(posts.map((post) => post.category))];
  const needle = query.trim().toLowerCase();
  const shown = posts.filter(
    (post) =>
      (category === 'All' || post.category === category) &&
      [post.title, post.category, post.content].some((text) => text.toLowerCase().includes(needle)),
  );

  return (
    <main id="content" className="shell min-h-screen pb-20 pt-36 md:pt-44">
      <h1 className="heading">
        Letters on{' '}
        <span onClick={onTap} className="select-none">Code</span>
      </h1>
      <p className="mt-4 max-w-[46ch] text-xl leading-normal text-muted">Notes on software engineering, product architecture and AI.</p>

      {writing && (
        <button type="button" className="btn-solid mt-8" onClick={() => (password ? edit(null) : setDialog('signin'))}>
          {password ? 'New post' : 'Sign in to write'}
        </button>
      )}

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
                {post.image && <img src={post.image} alt="" loading="lazy" className="mt-4 aspect-[4/3] w-full rounded-lg bg-surface object-cover" />}
              </div>
              <div>
                <h2 className="max-w-[32ch] text-2xl font-semibold leading-tight tracking-tight md:text-[1.75rem]">
                  <a href={`/blog/${post.slug}`} className="transition-colors after:absolute after:inset-0 group-hover:text-accent">{post.title}</a>
                </h2>
                <p className="mt-3 max-w-[56ch] text-lg text-muted">{excerptOf(post)}</p>
                {password && post.id !== undefined && (
                  <p className="relative z-10 mt-4 flex gap-1">
                    <button type="button" className="icon-btn" aria-label={`Edit ${post.title}`} onClick={() => edit(post)}><Pencil size={17} /></button>
                    <button type="button" className="icon-btn text-danger" aria-label={`Delete ${post.title}`} onClick={() => void remove(post.id!)}><Trash2 size={17} /></button>
                  </p>
                )}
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

      <Suspense fallback={null}>
        {dialog === 'signin' && (
          <SignIn
            onClose={() => setDialog(null)}
            onSignIn={(key) => {
              setPassword(key);
              edit(null);
            }}
          />
        )}
        {dialog === 'editor' && (
          <PostEditor
            post={editing}
            password={password}
            onClose={() => setDialog(null)}
            onSaved={() => {
              setDialog(null);
              refresh();
            }}
          />
        )}
      </Suspense>
    </main>
  );
}
