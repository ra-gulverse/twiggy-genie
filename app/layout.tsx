import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "./globals.css";
export const metadata = {
  title: "Twiggy Genie • Food delivery",
  description: "Find your next meal, your way.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
