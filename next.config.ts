import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["fd5a-39-34-172-89.ngrok-free.app"],
  images: { remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }] },
};

export default nextConfig;
