import type { Metadata } from 'next';
import './globals.css';
import { ShopProvider } from '@/context/ShopContext';
import { AosInitializer } from '@/components/common/AosInitializer';
import { MetaPixel } from '@/components/common/MetaPixel';
import { getStoreSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Reshans - Modern Fashion & Apparel Store',
  description:
    'Reshans luxury fashion and apparel ecommerce storefront with trending products, exclusive collections, and new arrivals.',
  icons: {
    icon: '/assets/logo/logo.png',
    shortcut: '/assets/logo/logo.png',
    apple: '/assets/logo/logo.png',
  },
  openGraph: {
    title: 'Reshans - Modern Fashion & Apparel Store',
    description:
      'Reshans luxury fashion and apparel ecommerce storefront with trending products, exclusive collections, and new arrivals.',
    url: 'https://reshans.com',
    siteName: 'Reshans',
    locale: 'en_US',
    type: 'website',
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialSettings = await getStoreSettings();

  return (
    <html lang="en">
      <body className="antialiased bg-white text-[#141414] font-satoshi selection:bg-[#093624] selection:text-[#F9F295]">
        <ShopProvider initialSettings={initialSettings}>
          <MetaPixel />
          <AosInitializer />
          {children}
        </ShopProvider>
      </body>
    </html>
  );
}
