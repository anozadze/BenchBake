import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
const ClassroomPreview = lazy(() => import("@/game/ui/ClassroomPreview"));
export const Route = createFileRoute("/classroom")({
  ssr: false,
  head: () => ({ meta: [{ title: "BenchBake · classroom preview" }, { name: "robots", content: "noindex" }] }),
  component: () => <Suspense fallback={<div className="loading-game">Warming up the classroom…</div>}><ClassroomPreview /></Suspense>,
});
