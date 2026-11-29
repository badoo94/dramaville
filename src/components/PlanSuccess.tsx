import { Link } from '@tanstack/react-router';
import { Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
export function PlanSuccess({label}:{planId:string;label:string}) {
 return <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-5 text-center"><Clock className="h-10 w-10 text-vip"/><h1 className="text-xl font-extrabold">Vérification du paiement</h1><p className="text-sm text-muted-foreground">{label} · L’accès sera activé après confirmation du paiement.</p><Button asChild><Link to="/">Retour aux séries</Link></Button></main>;
}
