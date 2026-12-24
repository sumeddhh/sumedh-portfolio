import { lazy, Suspense } from 'react';
import { SiteShell } from './components/SiteShell';
import HomePage from './HomePage';

const BlogListPage = lazy(() => import('./blog/BlogListPage'));
const BlogPostPage = lazy(() => import('./blog/BlogPostPage'));
const CleanPage = lazy(() => import('./clean/CleanPage'));

// This article used to live at the top level, and search engines still know that address.
if (window.location.pathname.startsWith('/software-development-nepal')) {
  window.history.replaceState(null, '', '/blog/software-development-nepal');
}

const path = window.location.pathname.replace(/\/+$/, '') || '/';

function Page() {
  if (path === '/blog') return <BlogListPage />;
  if (path.startsWith('/blog/')) return <BlogPostPage slug={path.slice('/blog/'.length)} />;
  if (path === '/clean') return <CleanPage />;
  return <HomePage />;
}

export default function App() {
  return (
    <SiteShell>
      <Suspense fallback={<div className="min-h-screen" />}>
        <Page />
      </Suspense>
    </SiteShell>
  );
}
