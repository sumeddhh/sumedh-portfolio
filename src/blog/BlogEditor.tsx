import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { blogAdmin, slugify, type Post } from './posts';

const CATEGORIES = ['Engineering', 'Editorial Insight', 'AI & Security'];
const DEFAULT_IMAGES = 8;

/** Same title, same picture, every time. */
const defaultImage = (seed: string) => {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `/blog_img_${(Math.abs(hash) % DEFAULT_IMAGES) + 1}.png`;
};

function Dialog({ title, onClose, wide = false, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={`w-[calc(100%-2rem)] border border-line bg-page p-6 text-ink backdrop:bg-[rgb(0_0_0/0.5)] md:p-8 ${wide ? 'max-w-3xl' : 'max-w-md'}`}
    >
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function SignIn({ onClose, onSignIn }: { onClose: () => void; onSignIn: (password: string) => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // A quick local check for typos. The server does the real one on every request.
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const now = new Date();
    const expected = `${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_blog`;
    if (password === expected) onSignIn(password);
    else setError('Wrong key');
  };

  return (
    <Dialog title="Sign in to write" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-2 block text-muted">Access key</span>
          <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="field" autoFocus />
        </label>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button type="submit" className="btn-solid w-full">Continue</button>
      </form>
    </Dialog>
  );
}

export function PostEditor({ post, password, onClose, onSaved }: { post: Post | null; password: string; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(post?.title ?? '');
  const [category, setCategory] = useState(post?.category ?? CATEGORIES[0]);
  const [content, setContent] = useState(post?.content ?? '');
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const slug = slugify(title);
    const blogData: Omit<Post, 'id'> = {
      title,
      slug,
      content,
      category,
      date: new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date()),
      read_time: `${Math.ceil(content.split(' ').length / 200)} Min Read`,
      ...(post ? {} : { image: defaultImage(slug) }),
    };
    try {
      const saved = await blogAdmin(password, post?.id ? { action: 'update', id: post.id, blogData } : { action: 'insert', blogData });
      if (saved.length === 0) throw new Error('Nothing was saved');
      onSaved();
    } catch (cause) {
      console.error('Blog save error:', cause);
      setError(`Couldn't save: ${cause instanceof Error ? cause.message : 'unknown error'}`);
    }
  };

  return (
    <Dialog title={post ? 'Edit post' : 'New post'} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-5 md:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-muted">Title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} className="field" required />
          </label>
          <label className="block">
            <span className="mb-2 block text-muted">Category</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)} className="field">
              {CATEGORIES.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
        </div>
        <label className="block">
          <span className="mb-2 block text-muted">Content (Markdown)</span>
          <textarea value={content} onChange={(event) => setContent(event.target.value)} className="field h-72 font-mono text-[0.9375rem] leading-relaxed" required />
        </label>
        {error && <p role="alert" className="text-danger">{error}</p>}
        <button type="submit" className="btn-solid w-full">{post ? 'Save changes' : 'Publish'}</button>
      </form>
    </Dialog>
  );
}
