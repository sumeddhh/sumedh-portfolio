import { EMAIL, LINKEDIN } from '../content';

export function SiteFooter() {
  return (
    <footer className="shell meta relative z-10 max-lg:z-30 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-8">
      <p>© {new Date().getFullYear()} Sumedh Bajracharya</p>
      <p className="flex gap-6">
        <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className="hover:text-ink">LinkedIn</a>
        <a href={`mailto:${EMAIL}`} className="hover:text-ink">Email</a>
      </p>
    </footer>
  );
}
