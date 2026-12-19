import { defineConfig } from 'vite';

// base './' so the build works on GitHub Pages under /vr-emergency-visual-cues/
export default defineConfig({ base: './', test: { environment: 'node' } });
