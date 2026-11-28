import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { fetchDramaCatalogServer, fetchDramaDetailServer, fetchDramaEpisodesServer, searchDramasServer, fetchStructureServer } from './dramabox.server';
const key=z.object({apiKey:z.string().max(256).optional()});
const book=z.object({bookId:z.string().min(1).max(64),apiKey:z.string().max(256).optional()});
export const getDramaCatalog=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>key.parse(d??{})).handler(({context})=>fetchDramaCatalogServer(context.supabase));
export const searchDramas=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({query:z.string().max(120),apiKey:z.string().max(256).optional()}).parse(d)).handler(({data,context})=>searchDramasServer(data.query,context.supabase));
export const getDramaDetail=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>book.parse(d)).handler(({data,context})=>fetchDramaDetailServer(data.bookId,context.supabase));
export const getDramaEpisodes=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>book.parse(d)).handler(({data,context})=>fetchDramaEpisodesServer(data.bookId,context.supabase));
export const getSeriesStructure=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({id:z.string().uuid()}).parse(d)).handler(({data,context})=>fetchStructureServer(data.id,context.supabase));
export const unlockEpisode=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({seriesId:z.string().uuid(),episodeIndex:z.number().int().min(0)}).parse(d)).handler(async({data,context})=>{
 const {data:eps,error}=await context.supabase.rpc('watch_episodes',{_series_id:data.seriesId});
 const ep=eps?.[data.episodeIndex]; if(error || !ep) throw new Error('Épisode indisponible');
 const result=await context.supabase.rpc('unlock_episode',{_episode_id:ep.id});
 if(result.error) throw new Error(result.error.message); return result.data;
});
export const getDownloadUrl=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({seriesId:z.string().uuid(),episodeIndex:z.number().int().min(0)}).parse(d)).handler(async({data,context})=>{
 const {drama}=await fetchDramaDetailServer(data.seriesId,context.supabase);
 if(!drama.downloadEnabled) throw new Error('Téléchargement non autorisé');
 const {episodes}=await fetchDramaEpisodesServer(data.seriesId,context.supabase);
 const ep=episodes[data.episodeIndex]; if(!ep?.videoUrl) throw new Error('Débloquez cet épisode avant de le télécharger');
 if(/\.m3u8(?:\?|$)/i.test(ep.videoUrl)) throw new Error('Cet épisode est un flux vidéo, pas un fichier téléchargeable');
 return {url:ep.videoUrl,filename:`${drama.bookName.replace(/[^\p{L}\p{N} -]/gu,'')}-${data.episodeIndex+1}.mp4`};
});
