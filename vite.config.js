import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'
import { createProxyAgent } from './scripts/vite-proxy-agent.mjs'
import { officePreviewAliases, officePreviewDependencies } from './scripts/office-preview-aliases.mjs'

// Soft-coded proxy timeouts (override via env vars when needed)
// Default raised to 20 min to accommodate long-running AI extractions on
// dense multi-page P&IDs (Instrument Index, PID Verification, PFD Quality).
// Must outlive the client-side fetch timeout (currently 18 min in
// InstrumentIndex.jsx) AND stay within Gunicorn's 20-min worker timeout,
// otherwise the proxy aborts the socket and the browser shows
// ERR_CONNECTION_RESET / "upstream proxy reset".
const PROXY_TIMEOUT_MS = Number(process.env.VITE_PROXY_TIMEOUT_MS || 1200000)
const PROXY_UPSTREAM_TIMEOUT_MS = Number(process.env.VITE_PROXY_UPSTREAM_TIMEOUT_MS || 1200000)

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load environment variables for this mode
  const env = loadEnv(mode, process.cwd(), '')
  const requestedPrecacheMB = Number(env.VITE_PWA_MAX_PRECACHE_MB)
  const precacheMB = Number.isFinite(requestedPrecacheMB) && requestedPrecacheMB > 0
    ? requestedPrecacheMB
    : 32
  const requestedWatchInterval = Number(env.VITE_WATCH_INTERVAL_MS)
  const watchInterval = Number.isFinite(requestedWatchInterval) && requestedWatchInterval > 0
    ? requestedWatchInterval
    : 3000
  
  // Smart API URL detection (soft-coded for Docker and production)
  // Priority: VITE_API_PROXY_TARGET env var → fallback to localhost:8000
  //
  // Modes (set in .env.local):
  //   LOCAL  → VITE_API_PROXY_TARGET=http://backend_local:8000
  //   PROD   → VITE_API_PROXY_TARGET=https://aiflowbackend-production.up.railway.app
  //
  let apiUrl = env.VITE_API_PROXY_TARGET || 'http://localhost:8000'
  const apiUrlObj = new URL(apiUrl)
  const targetHost = apiUrlObj.host // dynamic: 'localhost:8000' OR 'aiflowbackend-production.up.railway.app'
  // Docker DNS must not queue behind the file polling/source transforms that
  // share Node's native lookup worker pool. Other environments retain their
  // usual resolver. Fresh connections also pick up backend container changes.
  const proxyAgent = createProxyAgent(apiUrl, {
    disableKeepAlive: env.VITE_PROXY_DISABLE_KEEPALIVE === '1',
  })

  // Soft-coded: detect when pointing at production so we can warn in the browser
  const IS_PROD_BACKEND = !apiUrl.includes('localhost') && !apiUrl.includes('127.0.0.1') && !apiUrl.includes('backend_local') && !apiUrl.includes('aiflow_backend')

  console.log('🔧 Vite Config - Mode:', mode)
  console.log('🔧 Vite Config - Proxy Target:', apiUrl)
  if (IS_PROD_BACKEND) {
    console.log('⚠️  PROD BACKEND MODE — all API calls proxy to Railway production. Writes hit production data!')
  }

  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        // Manifest icons are already included by the PNG glob below. Leaving
        // Workbox's automatic manifest-icon inclusion enabled adds unrevisioned
        // duplicates and causes add-to-cache-list-conflicting-entries.
        includeManifestIcons: false,
        manifest: {
          id: '/',
          name: 'RADAI',
          short_name: 'RADAI',
          description: 'Next-generation AI-powered engineering workspace for the Oil & Gas industry',
          theme_color: '#0A1628',
          background_color: '#f5f6f8',
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          scope: '/',
          start_url: '/dashboard',
          orientation: 'any',
          lang: 'en',
          dir: 'ltr',
          categories: ['business', 'productivity', 'utilities'],
          icons: [
            {
              src: '/assets/radai-icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/assets/radai-icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/assets/radai-icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable'
            }
          ],
          // Desktop shortcuts for quick access to common features
          shortcuts: [
            {
              name: 'Login',
              short_name: 'Login',
              description: 'Quick login to RADAI',
              url: '/login',
              icons: [{ src: '/assets/radai-icon-192.png', sizes: '192x192', type: 'image/png' }]
            },
            {
              name: 'Dashboard',
              short_name: 'Dashboard',
              description: 'Open RADAI Dashboard',
              url: '/dashboard',
              icons: [{ src: '/assets/radai-icon-192.png', sizes: '192x192', type: 'image/png' }]
            },
            {
              name: 'PID Verification',
              short_name: 'PID',
              description: 'PID Verification Tool',
              url: '/engineering/process/pid-verification-v1', // SOFT-CODED: Updated to V1 route
              icons: [{ src: '/assets/radai-icon-192.png', sizes: '192x192', type: 'image/png' }]
            }
          ],
          launch_handler: {
            client_mode: ['navigate-existing', 'auto']
          }
        },
        workbox: {
          importScripts: ['/push-handler.js'],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          cleanupOutdatedCaches: true,
          // CRITICAL: Increase file size limit for precaching large bundles
          // Default 2 MB is too small for production builds with all features
          // The aligned full-feature bundle exceeds the former 20 MB limit.
          // Keep offline startup assets precached; operators can set an explicit
          // VITE_PWA_MAX_PRECACHE_MB budget without editing this configuration.
          maximumFileSizeToCacheInBytes: precacheMB * 1024 * 1024,
          // SOFT-CODED: Allow navigation to all routes (not just /)
          navigateFallback: 'index.html',
          navigateFallbackAllowlist: [/.*/], // Allow all paths for SPA routing
          navigateFallbackDenylist: [/^\/api\//, /^\/media\//, /^\/static\//],
          // Authenticated API responses can contain HR, payroll and project
          // data. Keep them network-only instead of persisting them in a
          // device-level service-worker cache.
          runtimeCaching: []
        },
        devOptions: {
          // localhost is a secure PWA context, so keep installability testable
          // during local development. Set VITE_PWA_DEV_ENABLED=false to opt out.
          enabled: env.VITE_PWA_DEV_ENABLED !== 'false',
          type: 'module',
          navigateFallback: 'index.html',
          navigateFallbackAllowlist: [/.*/] // Allow all paths in dev mode
        }
      })
    ],
    worker: { format: 'es' },
    resolve: {
      alias: {
        ...officePreviewAliases,
        '@': path.resolve(__dirname, './src'),
      },
      // Force a single instance of emotion so all chunks share the
      // same initialised module — prevents "styled_default is not a function"
      // when multiple vendor chunks each try to initialise their own copy.
      dedupe: [
        '@emotion/react',
        '@emotion/styled',
        '@mui/material',
        '@mui/private-theming',
        '@mui/styled-engine',
        '@mui/system',
        'react',
        'react-dom',
      ],
    },
    // Soft-coded: expose backend mode to the React app as a compile-time constant
    // Use in components: if (import.meta.env.VITE_IS_PROD_BACKEND === 'true') { ... }
    // process.env.NODE_ENV is defined for libraries that check the environment
    define: {
      '__PROD_BACKEND__': JSON.stringify(IS_PROD_BACKEND),
      'process.env.NODE_ENV': JSON.stringify(mode === 'production' ? 'production' : 'development'),
    },
    server: {
      host: '0.0.0.0', // Listen on all interfaces for Docker
      port: 5173, // Use port 5173 for local development
      watch: {
        usePolling: true, // Required for Docker on Windows (no native FS events through bind mounts)
        // Leave worker-pool capacity for API hostname resolution and source
        // transforms on Windows bind mounts. A one-second poll across this
        // application can saturate the pool even when no files change.
        interval: watchInterval,
        binaryInterval: watchInterval,
        // Polling generated reports competes with proxy DNS lookups for Node's
        // filesystem worker pool. Keep those outputs out of the watcher so API
        // requests stay responsive as local test artifacts accumulate.
        ignored: [
          '**/artifacts/**',
          '**/coverage/**',
          '**/dev-dist/**',
          '**/playwright-report/**',
          '**/test-results*/**',
          // Local tool worktrees, caches and dependency backups are not app
          // source; polling their thousands of files stalls dependency optimization.
          '**/.kilo/**',
          '**/.codex-temp/**',
          '**/.vite/**',
          '**/node_modules.*/**',
        ],
      },
      proxy: {
        // Local signed procurement documents use Django's MEDIA_URL. Proxy
        // them through Vite so relative attachment URLs open from previews.
        '/media': {
          target: apiUrl,
          changeOrigin: true,
          secure: false,
          ...(proxyAgent ? { agent: proxyAgent } : {}),
        },
        // Default legend symbol pictures (repo static files, served under
        // Django's STATIC_URL) — same relative-URL-from-a-different-origin
        // problem as /media above.
        '/static': {
          target: apiUrl,
          changeOrigin: true,
          secure: false,
          ...(proxyAgent ? { agent: proxyAgent } : {}),
        },
        '/api': {
          target: apiUrl,
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path,
          // Soft-coded explicit timeouts so a stuck upstream surfaces as a
          // 504 rather than hanging the browser request indefinitely.
          timeout: PROXY_TIMEOUT_MS,
          proxyTimeout: PROXY_UPSTREAM_TIMEOUT_MS,
          ...(proxyAgent ? { agent: proxyAgent } : {}),
          configure: (proxy, options) => {
            proxy.on('error', (err, req, res) => {
              // SOFT-CODED: send a proper JSON 503 instead of a silent empty 500
              // so the frontend shows a meaningful error (backend unreachable)
              const msg = JSON.stringify({
                error: 'backend_unavailable',
                message: `Proxy cannot reach backend at ${apiUrl}. Is it running?`,
                detail: err.message,
              })
              console.log(`❌ Proxy error → ${apiUrl}:`, err.message)
              if (!res.headersSent) {
                res.writeHead(503, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(msg) })
                res.end(msg)
              }
            })
            proxy.on('proxyReq', (proxyReq, req, res) => {
              // Forward the original host header for proper URL generation
              proxyReq.setHeader('X-Forwarded-Host', 'localhost:5173')
              proxyReq.setHeader('X-Forwarded-Proto', 'http')
              proxyReq.setHeader('X-Forwarded-For', req.socket.remoteAddress)
              // SOFT-CODED: Host derives from target URL — works for both localhost and Railway
              proxyReq.setHeader('Host', targetHost)
              // Search text, message cursors and OAuth codes stay out of diagnostics.
              const requestPath = (req.url || '').split('?')[0]
              console.log('📤 Proxy request:', req.method, requestPath, '→', apiUrl + requestPath)
            })
          }
        },
      },
    },
    build: {
      outDir: 'dist',
      rollupOptions: {
        output: {
          // Keep the module worker bytes unchanged, but use the JS extension
          // covered by nginx MIME rules and the existing PWA precache glob.
          assetFileNames: asset => asset.name === 'pdf.worker.min.mjs'
            ? 'assets/pdf.worker.min-[hash].js'
            : 'assets/[name]-[hash][extname]',
        },
      },
      // Production source maps more than doubled peak build memory for this
      // large application and exhausted Node's default 4 GB heap. Enable them
      // explicitly only in CI environments that upload maps to secure storage.
      sourcemap: env.VITE_BUILD_SOURCEMAP === 'true',
      // Soft-coded: Increase chunk size warning limit to 2 MB
      // Production bundles are large due to comprehensive feature set
      // Relying on Vite's automatic chunking to avoid circular dependencies
      chunkSizeWarningLimit: 2048, // 2 MB (default is 500 KB)
    },
    // Soft-coded: explicitly pre-bundle packages that use non-standard ESM
    // default exports so Vite's esbuild can wrap them correctly.
    // Root cause: @mui/material uses @emotion/styled via @mui/styled-engine.
    // Without pre-bundling @emotion packages, the default export can resolve
    // to undefined → "styled_default is not a function".
    //
    // 30 Oct 2026: the "styled_default is not a function" failure came back
    // as an esbuild 0.21.5 chunk-splitting defect (a chunk calling
    // styled_default() without importing init_styled()). Fixed by forcing
    // esbuild 0.24 via package.json "overrides" (cross-chunk lazy-init fix)
    // — the include list below is unchanged.
    optimizeDeps: {
      // Scan the application entry rather than archived builds and HTML reports.
      entries: ['index.html'],
      // Reuse the dependency cache across normal restarts. Vite invalidates it
      // when package metadata or this configuration changes; forcing every
      // restart can saturate esbuild on the Docker/Windows bind mount and make
      // the health endpoint stop responding.
      force: false,
      include: [
        ...officePreviewDependencies,
        '@emotion/styled',
        '@emotion/react',
        '@mui/styled-engine',
        '@mui/private-theming',
        '@mui/system',
        '@mui/system/createTheme',
        '@mui/material',
        '@mui/material/styles',
        // @mui/x-data-grid pulls in @emotion/styled for its own theming —
        // same "styled_default is not a function" failure mode as the MUI
        // packages above if it's left out of pre-bundling (see QHSE
        // DetailedView.jsx, the only current consumer).
        '@mui/x-data-grid',
      ],
    },
  }
})

