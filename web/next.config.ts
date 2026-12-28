import type { NextConfig } from "next";

const api = process.env.API_URL ?? "http://127.0.0.1:4100";

const config: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "images.pexels.com" },
    ],
  },
  // The browser talks to the API through this origin, so no CORS setup is needed.
  rewrites: async () => [{ source: "/api/:path*", destination: `${api}/api/:path*` }],
};
export default config;
