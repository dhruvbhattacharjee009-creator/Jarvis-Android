import "./globals.css";
import "./ecosystem.css";

export const metadata = {
  title: "JARVIS — Your Personal Intelligence",
  description: "A personal AI ecosystem for thinking, building and getting things done.",
  applicationName: "J.A.R.V.I.S.",
  appleWebApp: { capable: true, title: "JARVIS", statusBarStyle: "black-translucent" }
};

export const viewport = {
  themeColor: "#090d12",
  colorScheme: "dark"
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
