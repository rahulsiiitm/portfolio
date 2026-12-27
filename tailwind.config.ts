import type { Config } from "tailwindcss";

// The one red for the whole site, shared with the loading screen.
const racingRed = "#d62e37";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // DEFINING THE CUSTOM COLORS USED IN YOUR HERO
        "racing-red": racingRed,
        // Tailwind's own reds, rebuilt around the same hue so red-* classes match it
        red: {
          50: "#fcf3f4",
          100: "#f9dfe1",
          200: "#f3c0c3",
          300: "#eb969b",
          400: "#e16269",
          500: racingRed,
          600: racingRed,
          700: "#ad222a",
          800: "#8a1c23",
          900: "#6c181d",
          950: "#3d0b0e",
        },
        "carbon-black": "#111111",     // Deep Black
        "off-white": "#f4f4f4",        // The Studio Paper color
      },
      backgroundImage: {
        // DEFINING THE GRID PATTERN
        "grid-pattern": "linear-gradient(to right, #e5e5e5 1px, transparent 1px), linear-gradient(to bottom, #e5e5e5 1px, transparent 1px)",
      },
      backgroundSize: {
        "grid-pattern": "40px 40px",
      },
      fontFamily: {
        ammonite: ["var(--font-ammonite)"],
      }
    },
  },
  plugins: [],
};
export default config;