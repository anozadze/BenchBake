import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
const Game = lazy(() => import("@/game/ui/Game"));
export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({ meta: [
    { title: "BenchBake · A good bake is no accident" },
    { name: "description", content: "A tactile 3D bakery game about experiments, good recipes, and results that travel." },
    { property: "og:title", content: "BenchBake" },
    { property: "og:description", content: "One kitchen is just the beginning. Bake, learn and make a recipe other kitchens can repeat." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: () => <Suspense fallback={<div className="loading-game">Warming up the kitchen…</div>}><Game /></Suspense>,
});
