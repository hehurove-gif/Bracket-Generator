/* Paleta KOA (tokens tomados de koa-hub.com/esports, css/style.css: --void, --panel, --panel-2, --ink, --ink-muted,
   --ember, --blaze y el degradado «flame» del isotipo). Las clases de Tailwind existentes se reasignan aquí para que
   toda la interfaz cambie de identidad sin tocar cada componente:
     slate  → superficies y texto KOA        cyan   → dorado «ember» (acción principal, «por jugar»)
     amber  → dorado «ember» (avisos)        red    → rojo «blaze» (DQ, borrar, «en juego»)
     violet → naranja «flame» (títulos de ronda, simulación) */
const koa = {
  slate: {
    50: '#faf9f6', 100: '#f4f3ef', 200: '#dcdbd7', 300: '#c0bfc6', 400: '#9a9aa6',
    500: '#868692', 600: '#3b3b46', 700: '#2a2a33', 800: '#1b1b22', 900: '#131318', 950: '#0a0a0d',
  },
  ember: { 100: '#fff0c4', 200: '#ffe190', 300: '#ffd05c', 400: '#ffc633', 500: '#feba17', 600: '#e0a00a' },
  blaze: { 200: '#ffb8b8', 300: '#ff8a8a', 400: '#f55555', 500: '#ef2b2b', 600: '#cf1f1f' },
  flame: { 200: '#ffc7b8', 300: '#ff9b80', 400: '#ff7a58', 500: '#ff5a3c' },
};

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: { slate: koa.slate, cyan: koa.ember, amber: koa.ember, red: koa.blaze, violet: koa.flame },
      fontFamily: {
        display: ['"Barlow Condensed"', '"Arial Narrow"', 'sans-serif'],
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
      },
      backgroundImage: {
        flame: 'linear-gradient(100deg, #f5e37a 0%, #feba17 42%, #ff5a3c 72%, #ef2b2b 100%)',
      },
    },
  },
  plugins: [],
};
