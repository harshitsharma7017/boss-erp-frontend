import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// Generates the PNG icons in public/ from public/logo.svg. Run: npm run generate-icons -w @boss/web
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    transparent: { ...minimal2023Preset.transparent, resizeOptions: { background: '#0E0E10' } },
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#0E0E10' } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: '#0E0E10' } },
  },
  images: ['public/logo.svg'],
});
