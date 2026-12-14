import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BCA Study & Attendance Portal" },
      { name: "description", content: "Track attendance with the 75% rule and manage assignments." },
      { property: "og:title", content: "BCA Study & Attendance Portal" },
      { property: "og:description", content: "Track attendance with the 75% rule and manage assignments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
