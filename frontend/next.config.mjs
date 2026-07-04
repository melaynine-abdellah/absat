/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'http',  hostname: 'localhost', port: '8000' },
      { protocol: 'https', hostname: 'images.pexels.com' },
      { protocol: 'https', hostname: 'videos.pexels.com' },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:8000/api/:path*',
      },
      {
        // Proxy Django media files (uploaded editor assets) through Next dev server
        // so the browser can load /media/editor_uploads/<file> without knowing
        // that Django is on port 8000.
        source: '/media/:path*',
        destination: 'http://localhost:8000/media/:path*',
      },
    ]
  },
  webpack(config, { isServer }) {
    /* Konva depends on the native `canvas` package for Node SSR.
       We use dynamic imports with ssr:false for the editor, but webpack
       still tries to bundle it. This stub prevents the build error. */
    if (isServer) {
      config.externals = [
        ...(Array.isArray(config.externals) ? config.externals : []),
        { canvas: 'commonjs canvas' },
      ]
    }
    return config
  },
}

export default nextConfig
