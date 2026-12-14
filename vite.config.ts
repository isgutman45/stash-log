import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Strict CSP in production builds only (the dev server needs inline scripts).
// connect-src 'self' means the app cannot talk to any other server.
const csp: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace(
      '<meta charset="UTF-8" />',
      `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; script-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'" />`,
    ),
};

// BASE_PATH is set by the GitHub Pages workflow to "/<repo-name>/".
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react(), csp],
  test: {
    environment: 'node',
    setupFiles: ['tests/setup.ts'],
  },
});
