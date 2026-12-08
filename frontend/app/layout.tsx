import type { Metadata } from 'next'
import './globals.css'
import localFont from "next/font/local";
import { Outfit, Instrument_Serif } from "next/font/google";
import { cn } from "@/lib/utils";
import { NavigationProgress } from '@/components/NavigationProgress'
import { LangProvider } from '@/lib/i18n'
import { ThemeProvider } from '@/components/theme-provider'

const alakhbar = localFont({
  src: [
    { path: '../public/fonts/Alakhbar-Regular.ttf', weight: '400', style: 'normal' },
    { path: '../public/fonts/Alakhbar-Bold.ttf',    weight: '700', style: 'normal' },
    { path: '../public/fonts/Alakhbar-Heavy.ttf',   weight: '900', style: 'normal' },
  ],
  variable: '--font-sans',
  display: 'swap',
});

const serif = Instrument_Serif({
  subsets: ['latin', 'latin-ext'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

const outfit = Outfit({
  subsets: ['latin', 'latin-ext'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-outfit',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Absat — studio de production média',
  description: 'Streamlined media production for journalists and designers',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fr" className={cn("font-sans", alakhbar.variable, outfit.variable, serif.variable)} suppressHydrationWarning>
      <head>
        {/* Runs synchronously before paint — eliminates language flash */}
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            var l = localStorage.getItem('mpp_lang');
            if (l === 'ar') {
              document.documentElement.dir  = 'rtl';
              document.documentElement.lang = 'ar';
              document.documentElement.classList.add('lang-ar');
            }
          } catch(e) {}
        `}} />
      </head>
      <body style={{ fontFamily: 'var(--font-ui)' }}>
        <ThemeProvider>
          <LangProvider>
            <NavigationProgress />
            {children}
          </LangProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
