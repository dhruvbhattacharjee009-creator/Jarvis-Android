export default function manifest() {
  return {
    id: "/",
    name: "J.A.R.V.I.S. — Stark Systems",
    short_name: "JARVIS",
    description: "A personal intelligence system.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#090d12",
    theme_color: "#090d12",
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }
    ]
  };
}
