import { Moon, Sun } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { getTheme, setTheme, subscribeTheme } from '../lib/theme';

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeTheme, getTheme) === 'dark';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark theme"
      title={dark ? 'Turn the lights on' : 'Turn the lights off'}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      className="icon-btn"
    >
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
