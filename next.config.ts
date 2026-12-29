import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Good Knight is its own Vercel project, built from its own repo. Its files are served under this path.
  async rewrites() {
    const game = "https://good-knight.cameronspilker.com/games/good-knight";
    return [
      // A static page, so the site's layout and CSS never touch it. This gives it a clean address.
      { source: "/enchant-finder", destination: "/enchant-finder.html" },
      { source: "/games/good-knight", destination: `${game}/index.html` },
      { source: "/games/good-knight/:path+", destination: `${game}/:path+` },
    ];
  },
};

export default nextConfig;
