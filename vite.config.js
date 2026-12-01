import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Rutas relativas: la misma compilación sirve en workers.dev y en hetor.dev/tools/bracket/.
export default defineConfig({
  base: './',
  plugins: [react()],
});
