import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/frontend/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#0F2942",
          50: "#EEF3F8",
          100: "#D5E1EC",
          600: "#173C5E",
          700: "#0F2942",
          800: "#0B1F33",
          900: "#071524",
        },
        gold: {
          DEFAULT: "#C88A1E",
          50: "#FBF5E8",
          100: "#F6E8C8",
          500: "#C88A1E",
          600: "#A87215",
          700: "#85590E",
        },
        emeraldAction: {
          DEFAULT: "#0D7A5F",
          50: "#E8F5F1",
          100: "#C7E7DE",
          600: "#0D7A5F",
          700: "#095D48",
        },
        surface: {
          DEFAULT: "#F8FAFC",
          muted: "#F1F5F9",
        },
      },
      fontFamily: {
        serif: [
          "var(--font-merriweather)",
          "var(--font-devanagari)",
          "Georgia",
          "serif",
        ],
        sans: [
          "var(--font-jakarta)",
          "var(--font-devanagari)",
          "system-ui",
          "sans-serif",
        ],
        devanagari: ["var(--font-devanagari)", "sans-serif"],
      },
      fontSize: {
        xs: ["0.875rem", { lineHeight: "1.55" }],
        sm: ["0.95rem", { lineHeight: "1.65" }],
        base: ["1.05rem", { lineHeight: "1.7" }],
        lg: ["1.2rem", { lineHeight: "1.6" }],
        xl: ["1.35rem", { lineHeight: "1.45" }],
        "2xl": ["1.625rem", { lineHeight: "1.38" }],
        "3xl": ["2rem", { lineHeight: "1.28" }],
        "4xl": ["2.5rem", { lineHeight: "1.2" }],
      },
      lineHeight: {
        devanagari: "1.75",
      },
    },
  },
  plugins: [],
};

export default config;
