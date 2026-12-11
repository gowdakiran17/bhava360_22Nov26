import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { Suspense, type ReactNode } from 'react';
import '@fontsource/fraunces/latin-600.css';
import '@fontsource/noto-sans/latin-400.css';
import '@fontsource/noto-sans/latin-600.css';
import '@fontsource/noto-sans/latin-700.css';
import '@fontsource/noto-sans-kannada/kannada-400.css';
import '@fontsource/noto-sans-kannada/kannada-700.css';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import '@fontsource/fraunces/latin-600-italic.css';
import '@fontsource/fraunces/latin-500-italic.css';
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
import { consumerDeviceBootstrap } from '../lib/consumer-device';
import { requestLocale } from '../lib/request-locale';
import { light, dark } from '../lib/palette';
import { ConsumerNavigation } from './consumer-navigation';
import { SessionFallback } from './signin/session-fallback';
import { RegisterWorker } from './register-worker';
import './shell.css';
import './frame.css';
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
  const token = (await cookies()).get('__Host-bhava-consumer')?.value;
  const scope = token && /^[\w-]{43}$/.test(token)
    ? createHash('sha256').update(token).digest('hex')
    : undefined;
  const locale = await requestLocale();
  return (
    <html lang={locale} data-consumer-scope={scope} suppressHydrationWarning>
      <head>
        <meta name="theme-color" />
        {scope && <script dangerouslySetInnerHTML={{ __html: consumerDeviceBootstrap }} />}
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>
        <RegisterWorker />
        <Suspense><ConsumerNavigation locale={locale} /></Suspense>
        <ThemeProvider><SessionFallback locale={locale}>{children}</SessionFallback></ThemeProvider>
      </body>
    </html>
  );
}
