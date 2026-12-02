import type { ReactNode } from 'react';
import '@fontsource/fraunces/latin-600.css';
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/latin-600.css';
import '@fontsource/noto-sans/latin-700.css';
import '@fontsource/noto-sans-kannada/kannada-400.css';
import '@fontsource/noto-sans-kannada/kannada-700.css';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import '@fontsource/fraunces/latin-600-italic.css';
import '@fontsource/noto-sans/latin-500.css';
import '@fontsource/noto-sans/latin-800.css';
import '@fontsource/noto-sans-kannada/kannada-600.css';
import '@fontsource/noto-sans-kannada/kannada-800.css';
import '@fontsource/noto-sans-devanagari/devanagari-600.css';
import '@fontsource/noto-sans-devanagari/devanagari-800.css';
import '@bhava360/ui/tokens.css';
import '@bhava360/ui/components.css';
import { ThemeProvider } from '@bhava360/ui';
import { themeBootstrap } from '@bhava360/ui/bootstrap';
import { requestLocale } from '../lib/request-locale';
import { light, dark } from '../lib/palette';
import { RegisterWorker } from './register-worker';
import './shell.css';
export const metadata = {
  title: process.env.APP_DISPLAY_NAME || 'Bhava360',
  icons: { apple: '/icons/app_icon_180.png', icon: '/favicon.ico' },
};
export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: light.page },
    { media: '(prefers-color-scheme: dark)', color: dark.page },
  ],
};
export default async function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang={await requestLocale()} suppressHydrationWarning>
      <head>
        <meta name="theme-color" />
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>
        <RegisterWorker />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
