import type { ReactNode } from 'react';
import './tokens.css';
import './portal.css';

export const metadata = { title: 'Bhava360 Admin Portal', robots: { index: false, follow: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
