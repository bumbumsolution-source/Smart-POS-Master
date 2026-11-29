export const metadata = {
  title: 'Retail POS',
  description: 'Smart Billing & Inventory System',
  manifest: '/retail-manifest.json', // 👈 यह लाइन इसे असली ऐप बना देगी
  themeColor: '#2563eb',
};

export default function RetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
