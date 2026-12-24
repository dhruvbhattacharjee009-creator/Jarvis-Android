import "./globals.css";

export const metadata = {
  title: "J.A.R.V.I.S. | Stark Systems",
  description: "A personal intelligence system.",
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
