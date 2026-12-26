export default function manifest() {
  return {
    id: "/",
    name: "JARVIS — Personal Intelligence",
    short_name: "JARVIS",
    description: "Your personal AI ecosystem for thinking, building and getting things done.",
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
