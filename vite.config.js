import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

// GitHub Pages 주소: https://<사용자명>.github.io/treadmill-run/
const PAGES_BASE = '/treadmill-run/';

export default defineConfig(({ command }) => ({
  base: command === 'build' ? PAGES_BASE : '/',
  plugins: [basicSsl()],
  // three.js가 한 덩어리라 기본 경고(500KB, 압축 전)가 늘 뜬다. 실제 예산은 gzip 250KB로 npm run check:size가 검사.
  // preview.html = 캐릭터 미리보기 화면 (게임과 따로 열어 뛰는 모습·비율 확인)
  build: { chunkSizeWarningLimit: 800, rollupOptions: { input: { main: 'index.html', preview: 'preview.html' } } },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  test: {
    include: ['tests/unit/**/*.test.js'],
  },
}));
