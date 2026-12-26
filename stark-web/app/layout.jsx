import "./globals.css";
import "./ecosystem.css";
import ServiceWorkerRegister from "./service-worker-register";

export const metadata = {
  title: "JARVIS — Your Personal Intelligence",
  description: "A personal AI ecosystem for thinking, building and getting things done.",
  applicationName: "J.A.R.V.I.S.",
  appleWebApp: { capable: true, title: "JARVIS", statusBarStyle: "black-translucent" }
};

export const viewport = {
  themeColor: "#f4f2ed",
  colorScheme: "light"
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body><ServiceWorkerRegister />{children}</body>
    </html>
  );
}
