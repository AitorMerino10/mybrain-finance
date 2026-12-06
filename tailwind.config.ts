import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Tinta (#121418): sustituye a los oscuros por defecto en toda la app
        slate: {
          700: '#2A2E36',
          800: '#1D2026',
          900: '#121418',
        },
        background: "var(--background)",
        foreground: "var(--foreground)",
        brand: {
          primary: '#90EBD6',
          dark: '#073763',
          darkGreen: '#2D5F4F',
        },
      },
      fontFamily: {
        sans: ['Poppins', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
export default config;



