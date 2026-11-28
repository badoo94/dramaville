import { createFileRoute } from "@tanstack/react-router";
import { PlanSuccess } from "@/components/PlanSuccess";

// Secret post-payment landing: never linked from the public app.
export const Route = createFileRoute("/succès-afrodrama-semaine")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Paiement confirmé" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "description", content: "Activation de votre accès VIP." },
      { property: "og:title", content: "Paiement confirmé" },
      { property: "og:description", content: "Activation de votre accès VIP." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <PlanSuccess planId="afrodrama-semaine" label="Plan Afro Drama — Semaine" />,
});
