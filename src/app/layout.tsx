import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '生命之旅：香港升學與職場桌遊',
  description: '2–6 人共用一部 iPad 輪流遊玩的香港升學與職場桌遊',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#f8fafc',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="zh-HK" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
