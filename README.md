# ScamTracker FE

Next.js foundation page and API contract smoke route. Run `pnpm install --frozen-lockfile` and `pnpm dev` on Node.js 24.24.0. Set `API_ORIGIN` from `.env.example` to exercise the local backend through `GET /api/foundation`. The BE repository provides the shared Compose environment and publishes the pinned v1 echo contract.

## UI preset

The current baseline uses the [ScamTracker shadcn preset](https://ui.shadcn.com/create?preset=b5cjpD3po&base=radix&template=next) with Radix, Vega, Neutral, Teal, Inter, Lucide, and medium corners. The exact brand palette is defined in `app/globals.css`. Inter is included in the build via Fontsource. Add components using `pnpm exec shadcn add <component>` so the registry uses the existing aliases and component style.
