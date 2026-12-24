import { Fish, Menu, MessageCircle, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { openChat } from '../lib/chat';
import { ThemeToggle } from './ThemeToggle';

const LINKS = [
  { label: 'Work', href: '/#work' },
  { label: 'Stack', href: '/#stack' },
  { label: 'Experience', href: '/#experience' },
  { label: 'Blog', href: '/blog' },
  { label: 'Contact', href: '/#contact' },
];

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const onBlog = window.location.pathname.startsWith('/blog');

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setMenuOpen(false);
    // Rotating a phone can bring back the full header, which has no button to close this.
    const wide = window.matchMedia('(min-width: 768px)');
    const onWide = () => setMenuOpen(false);
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
    };
  }, [menuOpen]);

  return (
    <header className="header-fade fixed inset-x-0 top-0 z-40">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-6 focus:top-4 focus:z-10 focus:bg-page focus:px-3 focus:py-2">
        Skip to content
      </a>
      <div className="shell flex h-[4.5rem] items-center justify-between gap-2 lg:gap-6">
        <a href="/" className="font-semibold tracking-tight">
          Sumedh Bajracharya
        </a>

        <nav aria-label="Main" className="hidden items-center gap-6 md:flex lg:gap-8">
          {LINKS.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              aria-current={onBlog && href === '/blog' ? 'page' : undefined}
              className="text-[0.9375rem] font-medium text-muted transition-colors hover:text-ink aria-[current]:text-ink"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="-mr-2 flex items-center md:gap-1 max-md:[&>*]:w-10">
          <button type="button" onClick={openChat} className="icon-btn gap-2 lg:w-auto lg:px-4" aria-label="Talk to AI">
            <MessageCircle size={19} />
            <span className="hidden text-[0.9375rem] font-medium lg:inline">Talk to AI</span>
          </button>
          <a href="/clean" className="icon-btn" aria-label="Play with my fish tank" title="Play with my fish tank">
            <Fish size={20} />
          </a>
          <ThemeToggle />
          <button
            type="button"
            className="icon-btn md:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav id="mobile-menu" aria-label="Main" className="shell fixed inset-x-0 bottom-0 top-[4.5rem] bg-page pt-6 md:hidden">
          <ul className="divide-y divide-line border-y border-line">
            {LINKS.map(({ label, href }) => (
              <li key={label}>
                <a href={href} onClick={() => setMenuOpen(false)} className="block py-4 text-xl font-medium">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
