import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Crown, ExternalLink, Link2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { plansQuery, safePaymentUrl } from '@/lib/settings';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
type Plan=Database['public']['Tables']['plans']['Row'];
export function PricingGrid({edit=false}:{edit?:boolean}){
 const q=useQuery(plansQuery);const qc=useQueryClient();const [drafts,setDrafts]=useState<Plan[]>([]);const [busy,setBusy]=useState(false);
 const [linkPlan,setLinkPlan]=useState<string|null>(null);const [link,setLink]=useState('');const [payment,setPayment]=useState<Plan|null>(null);
 useEffect(()=>{if(q.data)setDrafts(q.data);},[q.data]);
 const rows=edit?drafts:(q.data??[]).filter(p=>p.is_active);
 function patch(id:string,key:'name'|'price_label'|'description'|'benefits'|'cta_label',text:string){setDrafts(prev=>prev.map(p=>p.id===id?{...p,[key]:text}:p));}
 async function save(){setBusy(true);try{for(const p of drafts){if(!p.name.trim())throw new Error('Chaque formule doit avoir un nom');if(p.payment_url&&!safePaymentUrl(p.payment_url))throw new Error('Le lien de paiement doit commencer par https://');const {error}=await supabase.from('plans').update({name:p.name.slice(0,120),price_label:p.price_label.slice(0,120),description:p.description.slice(0,1000),benefits:p.benefits.slice(0,4000),cta_label:p.cta_label.slice(0,120),payment_url:p.payment_url,is_active:p.is_active}).eq('id',p.id);if(error)throw error;}await qc.invalidateQueries({queryKey:['plans']});toast.success('Tarifs enregistrés');}catch(e){toast.error(e instanceof Error?e.message:'Enregistrement impossible');}finally{setBusy(false);}}
 function text(p:Plan,key:'name'|'price_label'|'description'|'benefits'|'cta_label',fallback:string,className:string){return <div contentEditable={edit} suppressContentEditableWarning role={edit?'textbox':undefined} aria-label={edit?`${key} ${p.id}`:undefined} onBlur={e=>{if(edit)patch(p.id,key,e.currentTarget.textContent??'');}} className={`${className} ${edit?'rounded-md border border-dashed border-border p-2 outline-none focus:border-neon':''}`}>{p[key]||fallback}</div>;}
 return <div className="space-y-6">
  {edit&&<div className="flex justify-end"><Button disabled={busy||!q.data} onClick={()=>void save()}><Save/>{busy?'Enregistrement…':'Enregistrer les tarifs'}</Button></div>}
  {q.isLoading?<p className="text-muted-foreground">Chargement des formules…</p>:q.isError?<p className="text-destructive">Tarifs indisponibles</p>:!rows.length?<p className="text-muted-foreground">Aucune formule disponible.</p>:<div className="grid gap-4 sm:grid-cols-2">{rows.map(p=><article key={p.id} className="flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-surface p-5">
   <div className="flex items-center justify-between gap-2"><Crown className={`h-6 w-6 ${p.scope==='afro'?'text-neon':'text-vip'}`}/>{edit&&<label className="flex items-center gap-2 text-xs">Affichée<Switch aria-label={`Afficher ${p.name}`} checked={p.is_active} onCheckedChange={v=>setDrafts(prev=>prev.map(x=>x.id===p.id?{...x,is_active:v}:x))}/></label>}</div>
   {text(p,'name','Nom de la formule','break-words text-lg font-extrabold')}
   <div>{text(p,'price_label','Prix','break-words text-2xl font-extrabold')}<p className="mt-1 text-xs text-muted-foreground">{p.days} jours · {p.scope==='afro'?'Catalogue Afro Drama':'Catalogue Général'}</p></div>
   {text(p,'description',p.scope==='afro'?'Vos séries Afro Drama en accès VIP.':'Vos séries du catalogue Général en accès VIP.','break-words text-sm text-muted-foreground')}
   {edit?text(p,'benefits','Accès aux épisodes VIP\nSans achat de points','whitespace-pre-line break-words text-sm'): <ul className="space-y-2 text-sm">{(p.benefits||'Accès aux épisodes VIP\nSans achat de points').split('\n').filter(Boolean).map((b,i)=><li key={i} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-neon"/><span className="break-words">{b}</span></li>)}</ul>}
   <div className="mt-auto space-y-2">{edit?text(p,'cta_label','S’abonner','text-center text-sm font-bold'):<Button disabled={!safePaymentUrl(p.payment_url)} title={!p.payment_url?'Paiement non configuré':undefined} className="h-auto min-h-10 w-full whitespace-normal break-words" onClick={()=>setPayment(p)}>{p.cta_label}</Button>}
    {edit&&<Button variant="outline" className="w-full" onClick={()=>{setLinkPlan(p.id);setLink(p.payment_url);}}><Link2/>{p.payment_url?'Modifier le lien':'Associer un paiement'}</Button>}
   </div>
  </article>)}</div>}
  <Dialog open={!!linkPlan} onOpenChange={open=>{if(!open)setLinkPlan(null);}}><DialogContent><DialogTitle>Lien de paiement</DialogTitle><DialogDescription>Adresse HTTPS de la page de paiement de cette formule.</DialogDescription><input type="url" aria-label="URL de paiement" value={link} onChange={e=>setLink(e.target.value)} placeholder="https://" className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm"/><Button onClick={()=>{if(link&&!safePaymentUrl(link)){toast.error('Lien HTTPS valide requis');return;}setDrafts(prev=>prev.map(p=>p.id===linkPlan?{...p,payment_url:link}:p));setLinkPlan(null);}}>Associer le lien</Button></DialogContent></Dialog>
  <Dialog open={!!payment} onOpenChange={open=>{if(!open)setPayment(null);}}><DialogContent className="flex h-[90dvh] w-[calc(100%-2rem)] max-w-3xl flex-col p-4"><DialogTitle>Paiement · {payment?.name}</DialogTitle><DialogDescription>Votre accès VIP sera activé après validation du paiement.</DialogDescription>{payment&&safePaymentUrl(payment.payment_url)&&<><iframe title="Page de paiement" src={payment.payment_url} referrerPolicy="strict-origin" sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" className="min-h-0 w-full flex-1 rounded-md border border-border bg-background"/><Button asChild variant="outline"><a href={payment.payment_url} target="_blank" rel="noopener noreferrer"><ExternalLink/>Ouvrir la page de paiement</a></Button></>}</DialogContent></Dialog>
 </div>;
}
