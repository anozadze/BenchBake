import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
const ClassroomPreview = lazy(() => import("@/game/ui/ClassroomPreview"));
export const Route = createFileRoute("/classroom")({
  ssr: false,
  head: () => ({ meta: [
    { title: "BenchBake · Classroom preview" },
    { name: "description", content: "Preview the BenchBake classroom sessions and their slides without playing the game." },
    { property: "og:title", content: "BenchBake · Classroom preview" },
    { property: "og:description", content: "Every classroom session and slide of BenchBake, on its own." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: () => <Suspense fallback={<div className="loading-game">Opening the classroom…</div>}><ClassroomPreview /></Suspense>,
});
