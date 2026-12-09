// 페이지 세 개를 빌드한다: 게임(index.html) + 관리자 페이지(admin.html) + 불멍 디자인 시스템(lab.html)
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(resolve(import.meta.dirname, 'package.json'), 'utf8'));

export default {
  // ✨ 게임 버전 (업데이트 소식 창: 버전이 바뀌면 다시 한 번 띄운다)
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin.html'),
        lab: resolve(import.meta.dirname, 'lab.html'), // 불멍 디자인 시스템 (실험실)
      },
    },
  },
};
