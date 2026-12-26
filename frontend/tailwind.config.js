/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["Archivo", "system-ui", "sans-serif"] },
      colors: {
        canvas: "var(--canvas)",
        surface: "var(--surface)",
        ink: "var(--ink)",
        muted: "var(--muted)",
        line: "var(--line)",
        accent: "var(--accent)",
        "accent-soft": "var(--accent-soft)",
        "on-accent": "var(--on-accent)",
        danger: "var(--danger)",
        training: "var(--training)",
        // Compatibility ramps for pages awaiting their individual redesign.
        brand: {
          50: "#edf8f1", 100: "#d5f3e2", 200: "#afe7c8", 300: "#85d8ac",
          400: "#5fc792", 500: "#21805a", 600: "#17704a", 700: "#105b3c",
          800: "#114831", 900: "#103923", 950: "#08251a",
        },
        slate: {
          50: "#e9eeea", 100: "#dfe8e2", 200: "#cedad2", 300: "#c2cfc7",
          400: "#b0bfb6", 500: "#55635b", 600: "#46564d", 700: "#405046",
          800: "#36443b", 900: "#2c3931", 950: "#26302b",
        },
      },
    },
  },
  plugins: [],
};
