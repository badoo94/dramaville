import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { settingsQuery } from '@/lib/settings';
import { uploadMedia } from '@/lib/media';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
export function AppSettingsTab(){const q=useQuery(settingsQuery);const qc=useQueryClient();const [busy,setBusy]=useState(false);
 async function setLogo(url:string){const {error}=await supabase.from('app_settings').update({logo_url:url}).eq('id',1);if(error)throw error;await qc.invalidateQueries({queryKey:['app-settings']});toast.success('Logo enregistré');}
 async function upload(file:File){if(!['image/png','image/jpeg','image/webp','image/svg+xml'].includes(file.type)||file.size>5*1024*1024){toast.error('Choisissez une image PNG, JPG, WebP ou SVG de moins de 5 Mo');return;}setBusy(true);try{await setLogo(await uploadMedia(file,'logos'));}catch(e){toast.error(e instanceof Error?e.message:'Téléversement impossible');}finally{setBusy(false);}}
 return <section className="space-y-5"><h2 className="text-base font-extrabold">Logo de l’application</h2>{q.data?.logo_url?<img src={q.data.logo_url} alt="Logo actuel" className="h-24 w-24 rounded-md border border-border object-contain"/>:<ImagePlus className="h-16 w-16 text-muted-foreground"/>}<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" aria-label="Téléverser le logo" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);}} className="w-full text-sm"/>{busy&&<p className="text-sm text-muted-foreground">Téléversement…</p>}{q.data?.logo_url&&<Button variant="outline" disabled={busy} onClick={()=>void setLogo('').catch(()=>toast.error('Suppression impossible'))}><Trash2/>Retirer le logo</Button>}</section>;
}
