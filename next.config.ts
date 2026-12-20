import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/setup": ["./seed/**"],
  },
  serverExternalPackages: ["exceljs", "docx"],
};

export default nextConfig;
