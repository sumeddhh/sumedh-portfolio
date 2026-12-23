import Markdown from 'markdown-to-jsx';
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { useToast } from '../components/Toast';
import { usePageMeta } from '../lib/usePageMeta';
import { BUILT_IN, excerptOf, fetchPost, slugify, type Post } from './posts';

function CodeBlock(props: ComponentProps<'pre'>) {
  const ref = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ref.current?.innerText ?? '');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the code is still selectable.
    }
  };
  return (
    <div className="relative">
      <pre {...props} ref={ref} className="overflow-x-auto rounded-lg bg-surface p-5 pr-20 font-mono text-[0.9375rem] leading-relaxed" />
      <button type="button" onClick={() => void copy()} className="meta absolute right-3 top-3 px-2 py-1 hover:text-ink">
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

const markdownOptions = { slugify, overrides: { pre: CodeBlock } };

export default function BlogPostPage({ slug }: { slug: string }) {
  const [post, setPost] = useState<Post | null | undefined>(() => BUILT_IN.find((p) => p.slug === slug));

  useEffect(() => {
    if (post !== undefined) return;
    let current = true;
    void fetchPost(slug).then((found) => current && setPost(found));
    return () => {
      current = false;
    };
  }, [post, slug]);

  if (post === undefined) return <main id="content" className="shell min-h-screen pt-44 text-xl text-muted">Loading the post...</main>;
  if (post === null) {
    return (
      <main id="content" className="shell min-h-screen pt-44">
        <h1 className="heading">Can't find that post</h1>
        <p className="mt-5 text-xl text-muted">It may have moved, or it never existed.</p>
        <a href="/blog" className="link mt-8 inline-block">Back to the blog</a>
      </main>
    );
  }
  return <Article post={post} />;
}

function Article({ post }: { post: Post }) {
  const { toast, show } = useToast();
  const [active, setActive] = useState('');
  const headings = useMemo(
    () => [...post.content.matchAll(/^##\s+(.+)$/gm)].map(([, text]) => ({ text, id: slugify(text) })),
    [post.content],
  );

  usePageMeta(`${post.title} | Sumedh Bajracharya`, excerptOf(post, 160));

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setActive(entry.target.id)),
      { rootMargin: '-10% 0% -70% 0%' },
    );
    document.querySelectorAll('.article h2[id]').forEach((heading) => observer.observe(heading));
    return () => observer.disconnect();
  }, [post]);

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      show('Link copied');
    } catch {
      show("Couldn't copy the link");
    }
  };

  return (
    <main id="content" className="shell pb-16 pt-36 md:pt-44">
      <header className="max-w-5xl">
        <p className="text-muted">{post.category}</p>
        <h1 className="mt-3 max-w-[22ch] font-semibold leading-[1.1] tracking-display [font-size:clamp(2.125rem,4.2vw,3.5rem)]">{post.title}</h1>
        <p className="meta mt-7">Sumedh Bajracharya, {post.date}, {post.read_time.toLowerCase()}</p>
      </header>

      <div className="mt-14 grid gap-12 border-t border-line pt-12 lg:grid-cols-[15rem_minmax(0,42rem)] lg:gap-20">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          {headings.length > 0 && (
            <nav aria-label="Contents">
              <ul className="space-y-2.5">
                {headings.map(({ id, text }) => (
                  <li key={id}>
                    <a href={`#${id}`} aria-current={active === id ? 'true' : undefined} className="text-muted transition-colors hover:text-ink aria-[current]:font-semibold aria-[current]:text-accent">
                      {text}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <button type="button" onClick={() => void share()} className="link mt-6">Copy link</button>
        </aside>
        <article className="article">
          <Markdown options={{ ...markdownOptions, forceBlock: true }}>{post.content}</Markdown>
        </article>
      </div>

      <section className="mt-28 border-t border-line pt-16">
        <h2 className="heading">Got something in mind? Say hi.</h2>
        <p className="mt-8 flex flex-wrap gap-3">
          <a href="/#contact" className="btn-solid">Contact me</a>
          <a href="/blog" className="btn-quiet">Back to the blog</a>
        </p>
      </section>
      {toast}
    </main>
  );
}
