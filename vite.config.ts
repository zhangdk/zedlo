import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';

/**
 * 生产构建注入安全 HTTP 头的 Vite 插件。
 *
 * 在 index.html 的 <head> 中添加 CSP meta 标签。
 * 部署时也应在 Web 服务器层配置对应的 HTTP 响应头。
 */
function securityHeadersPlugin(): Plugin {
  return {
    name: 'security-headers',
    apply: 'build',
    transformIndexHtml(html) {
      // CSP: 允许 self + inline styles (R3F 需要) + WASM (sql.js) + blob: (three.js worker)
      const csp = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'self' blob:",
        "child-src 'self' blob:",
        "frame-ancestors 'self' *",
      ].join('; ');

      return html.replace(
        '<head>',
        `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp}">`,
      );
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), securityHeadersPlugin()],
  resolve: {
    alias: {
      // sql.js 的 browser build 有参数绑定 bug（prepare 方法忽略第二个参数），
      // 强制使用 default build 以确保 db.run(sql, params) 正常工作。
      'sql.js': 'sql.js/dist/sql-wasm.js',
      // Workspace package alias — 开发时直接引用源码
      '@zedlo/shape-pack-aws': path.resolve(__dirname, 'packages/shape-pack-aws/src/index.ts'),
    },
  },
});
