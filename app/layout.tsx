import "./globals.css";
export const metadata = {
  title: "Glowkind | Supplier desk",
  description: "Purchase orders and supplier follow-ups",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
