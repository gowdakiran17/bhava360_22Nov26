'use client';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export type Theme = 'system' | 'light' | 'dark';
const Context = createContext<{
  choice: Theme;
  choose: (value: Theme) => void;
} | null>(null);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState<Theme>('system');
  useEffect(() => {
    setChoice((document.documentElement.dataset.theme as Theme) || 'system');
  }, []);
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    function sync() {
      const meta =
        document.querySelector('meta[name="theme-color"]') ||
        document.head.appendChild(document.createElement('meta'));
      meta.setAttribute('name', 'theme-color');
      meta.setAttribute(
        'content',
        getComputedStyle(document.documentElement)
          .getPropertyValue('--page')
          .trim(),
      );
    }
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [choice]);
  function choose(value: Theme) {
    document.documentElement.dataset.theme = value;
    try {
      localStorage.setItem('bhava-theme', value);
    } catch {}
    const url = new URL(location.href);
    if (
      ['/design-system', '/dev/gallery'].includes(url.pathname) &&
      url.searchParams.has('theme')
    ) {
      url.searchParams.delete('theme');
      history.replaceState(history.state, '', url);
    }
    setChoice(value);
  }
  return (
    <Context.Provider value={{ choice, choose }}>{children}</Context.Provider>
  );
}
export function useTheme() {
  const context = useContext(Context);
  if (!context) throw new Error('ThemeProvider is required');
  return context;
}
