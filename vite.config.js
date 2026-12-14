import { defineConfig } from "vite";

/**
 * 只在构建产物里注入 CSP：
 * 开发模式下 Vite 需要 WebSocket 热更新，注入严格 CSP 会误伤，所以生产环境才启用。
 */
function cspPlugin() {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self' https://api.github.com",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");

  return {
    name: "gitrepocity-csp",
    apply: "build",
    transformIndexHtml(html) {
      const meta = `    <meta http-equiv="Content-Security-Policy" content="${policy}" />\n`;
      return html.replace("  </head>", `${meta}  </head>`);
    },
  };
}

// base 用相对路径：dist 可以直接放到 GitHub Pages / Vercel / Cloudflare Pages 的任意子路径下
export default defineConfig({
  base: "./",
  build: {
    target: "es2022",
    outDir: "dist",
  },
  plugins: [cspPlugin()],
});
