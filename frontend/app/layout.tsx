import type { Metadata } from 'next'
import './globals.css'
import localFont from "next/font/local";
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

export const metadata: Metadata = {
  title: 'MPP — Media Production Platform',
  description: 'Streamlined media production for journalists and designers',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fr" className={cn("font-sans", alakhbar.variable)} suppressHydrationWarning>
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
      <body style={{ fontFamily: 'var(--font-alakhbar)' }}>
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
