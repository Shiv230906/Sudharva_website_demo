/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#0F1A36',
          900: '#172554',
          800: '#1E3A8A',
          700: '#1D4ED8',
        },
        magenta: {
          500: '#E11D48',
          600: '#BE123C',
          DEFAULT: '#E11D48',
        },
        pastel: {
          blue: '#EFF6FF',
          sky: '#E0F2FE',
          pink: '#FCE7F3',
          purple: '#F3E8FF',
          bg: '#F4F7FB',
        }
      },
      backgroundImage: {
        'page-gradient': 'linear-gradient(180deg, #EDF2F9 0%, #F5F8FC 50%, #FAF5F8 100%)',
        'pink-gradient': 'linear-gradient(135deg, #EC4899 0%, #8B5CF6 100%)',
        'magenta-gradient': 'linear-gradient(135deg, #E11D48 0%, #BE123C 100%)',
      }
    },
  },
  plugins: [],
}
