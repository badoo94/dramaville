import { createFileRoute } from "@tanstack/react-router";
import { PlanSuccess } from "@/components/PlanSuccess";

// Secret post-payment landing: never linked from the public app.
export const Route = createFileRoute("/_authenticated/succès-afrodrama-mois")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Paiement Afro Drama mensuel confirmé — Afro Drama Hub" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "description", content: "Confirmation du paiement et activation de votre accès VIP Afro Drama mensuel." },
      { property: "og:title", content: "Paiement Afro Drama mensuel confirmé — Afro Drama Hub" },
      { property: "og:description", content: "Confirmation du paiement et activation de votre accès VIP Afro Drama mensuel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <PlanSuccess planId="afrodrama-mois" label="Plan Afro Drama — Mois" />,
});
