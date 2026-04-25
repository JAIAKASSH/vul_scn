/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        orbitron: ["Orbitron", "monospace"],
        rajdhani: ["Rajdhani", "sans-serif"],
        mono: ["Share Tech Mono", "monospace"],
      },
      keyframes: {
        scanProgress: {
          "0%": { width: "0%" },
          "60%": { width: "85%" },
          "90%": { width: "92%" },
          "100%": { width: "92%" },
        },
      },
      animation: {
        scanProgress: "scanProgress 3s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
