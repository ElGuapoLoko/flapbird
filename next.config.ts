import type { NextConfig } from "next";

/**
 * Next.js configuration
 * ------------------------------------------------------------------
 * The game is 100% client-side (Canvas + Web Audio + localStorage),
 * so it can be shipped as a fully static site to GitHub Pages.
 *
 * Two build targets are supported via the `DEPLOY_TARGET` env var:
 *
 *  - default (`DEPLOY_TARGET` unset):  `output: "standalone"`
 *      used by `bun run build` for a Node server / Docker image.
 *
 *  - `DEPLOY_TARGET=pages`:            `output: "export"`
 *      used by the GitHub Actions "Deploy to Pages" workflow.
 *      Produces a static `out/` folder. `basePath` / `assetPrefix`
 *      are derived from `GITHUB_REPOSITORY` so assets resolve under
 *      `https://<user>.github.io/<repo>/`.
 *
 * Local `bun run dev` is unaffected — `output` is ignored in dev mode.
 */
const isPagesDeploy = process.env.DEPLOY_TARGET === "pages";

const repo = process.env.GITHUB_REPOSITORY?.split("/")[1] ?? "";
const basePath = isPagesDeploy && repo ? `/${repo}` : "";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  ...(isPagesDeploy
    ? {
        output: "export" as const,
        images: { unoptimized: true },
        basePath,
        assetPrefix: basePath,
        // GitHub Pages serves directory indexes; trailing slash keeps
        // deep links working without a server-side rewrite.
        trailingSlash: true,
      }
    : {
        output: "standalone" as const,
      }),
};

export default nextConfig;
