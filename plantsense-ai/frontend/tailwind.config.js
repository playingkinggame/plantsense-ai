/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: { 50: "#f1f7f3", 100: "#dcece2", 200: "#b9d9c6", 300: "#8bbfa2", 400: "#5ca07c", 500: "#3a8460", 600: "#2a6a4c", 700: "#23553e", 800: "#1e4433", 900: "#0f2a1f", 950: "#08170f" },
        lime: { 300: "#d4f27a", 400: "#c1e853", 500: "#a8d12f" },
        sand: { 50: "#fbfaf6", 100: "#f4f2ea" },
      },
      boxShadow: { soft: "0 1px 2px rgba(15,42,31,.06), 0 8px 24px -12px rgba(15,42,31,.18)" },
    },
  },
  plugins: [],
};
