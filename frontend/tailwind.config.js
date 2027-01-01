/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    screens: {
      sm: "640px",
      md: "768px",
      lg: "1000px",
      xl: "1280px",
      "2xl": "1536px",
    },
    borderRadius: {
      none: "0px",
      sm: "2px",
      DEFAULT: "3px",
      md: "3px",
      lg: "3px",
      xl: "3px",
      "2xl": "4px",
      "3xl": "4px",
      full: "9999px",
    },
    extend: {
      fontSize: {
        xs: ["12.5px", { lineHeight: "1.35" }],
        sm: ["14px", { lineHeight: "1.4" }],
        base: ["15px", { lineHeight: "1.45" }],
      },
      fontFamily: {
        sans: [
          '"Saira Semi Condensed"',
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          "sans-serif",
        ],
        mono: ["JetBrains Mono", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
