import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      // Point to local dist so you can test without publishing.
      // After publishing, remove these aliases and install @ekaone/rendition normally.
      "@ekaone/rendition/react": path.resolve(__dirname, "../../dist/react/index.js"),
      "@ekaone/rendition/utils": path.resolve(__dirname, "../../dist/utils/index.js"),
      "@ekaone/rendition": path.resolve(__dirname, "../../dist/index.js"),
    };
    return config;
  },
};

export default nextConfig;
