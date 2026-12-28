import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

const apiProxy = {
  '/api': {
    target: `http://localhost:${process.env.PIX_API_PORT ?? 3000}`,
    // The API rejects tokens whose audience is not the forwarded origin
    xfwd: true,
  },
};

export default defineConfig({
  plugins: [vue()],
  server: { port: 4206, strictPort: true, proxy: apiProxy },
  preview: { port: 4206, strictPort: true, proxy: apiProxy },
});
