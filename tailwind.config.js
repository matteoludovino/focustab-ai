/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./*.tsx",
    "./components/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          50: "#fafafa",
          100: "#f4f4f5",
          800: "#1c1c1f",
          900: "#111113",
          950: "#0a0a0b"
        },
        accent: {
          400: "#8b8ff8",
          500: "#6d6ff5",
          600: "#5457e0"
        }
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"]
      },
      borderRadius: {
        xl2: "1.25rem"
      }
    }
  },
  plugins: []
}
