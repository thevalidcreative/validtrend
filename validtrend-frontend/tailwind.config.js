/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        tiktokRed: "#FE2C55",
        tiktokBlue: "#25F4EE",
      },
    },
  },
  plugins: [],
};
