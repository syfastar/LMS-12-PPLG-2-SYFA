/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        gray: {
          50: "rgb(var(--lumina-gray-50) / <alpha-value>)",
          100: "rgb(var(--lumina-gray-100) / <alpha-value>)",
          200: "rgb(var(--lumina-gray-200) / <alpha-value>)",
          300: "rgb(var(--lumina-gray-300) / <alpha-value>)",
          400: "rgb(var(--lumina-gray-400) / <alpha-value>)",
          500: "rgb(var(--lumina-gray-500) / <alpha-value>)",
          600: "rgb(var(--lumina-gray-600) / <alpha-value>)",
          700: "rgb(var(--lumina-gray-700) / <alpha-value>)",
          800: "rgb(var(--lumina-gray-800) / <alpha-value>)",
          900: "rgb(var(--lumina-gray-900) / <alpha-value>)",
          950: "rgb(var(--lumina-gray-950) / <alpha-value>)",
        },
        sidebar: "#0B1220",
        brand: {
          DEFAULT: "#16A085",
          dark: "rgb(var(--lumina-brand-dark-rgb) / <alpha-value>)",
          light: "rgb(var(--lumina-brand-light-rgb) / <alpha-value>)",
        },
        status: {
          pending: "#E4574C",
          progress: "#E0A93E",
          done: "#2FAE66",
        },
      },
    },
  },
  plugins: [],
};
