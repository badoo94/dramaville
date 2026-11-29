import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { DramaItem } from './dramabox.types';
import { useAuth } from '@/hooks/use-auth';
import { unlockEpisode } from './dramabox.functions';
import { settingsQuery } from './settings';
import type { SeasonBlock } from './series';
export type AppTab='home'|'foryou'|'playlist'|'ranking'|'profile';
export interface WatchHistoryEntry {drama:DramaItem;episodeIndex:number;currentTime:number;duration:number;updatedAt:number}
export interface PersistedState {coins:number;isVip:boolean;checkInStreak:number;lastCheckInDate:string|null;claimedMissions:string[];favorites:DramaItem[];likedIds:string[];downloads:DramaItem[];watchHistory:Record<string,WatchHistoryEntry>;unlockedEpisodes:Record<string,number[]>;customApiKey:string}
export const EPISODE_UNLOCK_COST=50;
export const FREE_EPISODE_COUNT=5;
export const DEFAULT_STATE:PersistedState={coins:0,isVip:false,checkInStreak:0,lastCheckInDate:null,claimedMissions:[],favorites:[],likedIds:[],downloads:[],watchHistory:{},unlockedEpisodes:{},customApiKey:''};
export function isEpisodeUnlocked(state:Pick<PersistedState,'isVip'|'unlockedEpisodes'>,bookId:string,episodeIndex:number,opts?:{isFree?:boolean}){
 if(opts?.isFree ?? episodeIndex<FREE_EPISODE_COUNT) return true;
 return state.isVip || (state.unlockedEpisodes[bookId]?.includes(episodeIndex)??false);
}
export function hasVipAccess(scope:'afro'|'general',access:{localVip:boolean;afroUntil:string|null;generalUntil:string|null},now=Date.now()){
 const until=scope==='afro'?access.afroUntil:access.generalUntil;
 return !!until && new Date(until).getTime()>now;
}
interface Target {drama:DramaItem;episodeIndex:number}
interface PaywallTarget extends Target {onUnlocked?:()=>void}
interface DrawerTarget {drama:DramaItem;currentIndex:number;onSelect:(idx:number)=>void}
interface AppStoreValue {
 state:PersistedState;activeTab:AppTab;setActiveTab:(tab:AppTab)=>void;
 detailDrama:DramaItem|null;openDetail:(drama:DramaItem)=>void;closeDetail:()=>void;
 playerTarget:Target|null;openPlayer:(drama:DramaItem,index?:number)=>void;closePlayer:()=>void;
 episodeDrawerDrama:DrawerTarget|null;openEpisodeDrawer:(drama:DramaItem,index:number,onSelect:(idx:number)=>void)=>void;closeEpisodeDrawer:()=>void;
 paywallTarget:PaywallTarget|null;openPaywall:(drama:DramaItem,index:number,onUnlocked?:()=>void)=>void;closePaywall:()=>void;
 toggleFavorite:(drama:DramaItem)=>void;toggleLike:(id:string)=>void;toggleDownload:(drama:DramaItem)=>void;
 recordProgress:(drama:DramaItem,index:number,time:number,duration:number)=>void;removeHistory:(id:string)=>void;
 unlockEpisodeWithCoins:(id:string,index:number)=>Promise<boolean>;totalCoins:number;episodeCost:number;
 vipFor:(drama:DramaItem)=>boolean;canWatch:(drama:DramaItem,index:number,isFree?:boolean)=>boolean;
 setCustomApiKey:(key:string)=>void;
}
const AppStoreContext=createContext<AppStoreValue|null>(null);
export function AppStoreProvider({children}:{children:ReactNode}){
 const {user,profile,refreshProfile}=useAuth();const qc=useQueryClient();
 const settings=useQuery(settingsQuery);
 const [state,setState]=useState(DEFAULT_STATE);const [hydrated,setHydrated]=useState(false);
 const [activeTab,setActiveTab]=useState<AppTab>('home');
 const [detailDrama,setDetailDrama]=useState<DramaItem|null>(null);
 const [playerTarget,setPlayerTarget]=useState<Target|null>(null);
 const [episodeDrawerDrama,setEpisodeDrawerDrama]=useState<DrawerTarget|null>(null);
 const [paywallTarget,setPaywallTarget]=useState<PaywallTarget|null>(null);
 const storageKey=user?`afrodrama_library_${user.id}`:null;
 useEffect(()=>{setHydrated(false);setState(DEFAULT_STATE);if(!storageKey)return;
  try{const raw=window.localStorage.getItem(storageKey);if(raw){const parsed=JSON.parse(raw) as Partial<PersistedState>;setState({...DEFAULT_STATE,favorites:Array.isArray(parsed.favorites)?parsed.favorites:[],likedIds:Array.isArray(parsed.likedIds)?parsed.likedIds:[],watchHistory:parsed.watchHistory??{}});}}catch{/* Ignore corrupt preferences. */}setHydrated(true);
 },[storageKey]);
 useEffect(()=>{if(!hydrated||!storageKey)return;try{window.localStorage.setItem(storageKey,JSON.stringify({favorites:state.favorites,likedIds:state.likedIds,watchHistory:state.watchHistory}));}catch{/* Ignore storage quota. */}},[state,hydrated,storageKey]);
 const vipFor=useCallback((drama:DramaItem)=>hasVipAccess(drama.scope??'general',{localVip:false,afroUntil:profile?.vip_afro_until??null,generalUntil:profile?.vip_general_until??null}),[profile]);
 const canWatch=useCallback((drama:DramaItem,index:number,isFree?:boolean)=>{
  const blocks=qc.getQueryData<SeasonBlock[]>(['series-structure',drama.seriesId]);
  const ep=blocks?.flatMap(b=>b.episodes)[index];
  if(ep) return !!ep.videoUrl;
  return !!isFree || vipFor(drama);
 },[qc,vipFor]);
 const unlockEpisodeWithCoins=useCallback(async(bookId:string,episodeIndex:number)=>{
  const seriesId=bookId.replace(/^db-/,'');
  try{await unlockEpisode({data:{seriesId,episodeIndex}});refreshProfile();await qc.invalidateQueries({queryKey:['series-structure',seriesId]});await qc.invalidateQueries({queryKey:['dramabox-episodes']});toast.success('Épisode débloqué');return true;}catch(e){toast.error(e instanceof Error?e.message:'Déblocage impossible');return false;}
 },[qc,refreshProfile]);
 const value=useMemo<AppStoreValue>(()=>({state,activeTab,setActiveTab,detailDrama,openDetail:setDetailDrama,closeDetail:()=>setDetailDrama(null),playerTarget,
  openPlayer:(drama,index)=>{setDetailDrama(null);setPlayerTarget({drama,episodeIndex:index??state.watchHistory[drama.bookId]?.episodeIndex??0});},closePlayer:()=>setPlayerTarget(null),
  episodeDrawerDrama,openEpisodeDrawer:(drama,currentIndex,onSelect)=>setEpisodeDrawerDrama({drama,currentIndex,onSelect}),closeEpisodeDrawer:()=>setEpisodeDrawerDrama(null),
  paywallTarget,openPaywall:(drama,episodeIndex,onUnlocked)=>setPaywallTarget({drama,episodeIndex,...(onUnlocked?{onUnlocked}:{})}),closePaywall:()=>setPaywallTarget(null),
  toggleFavorite:drama=>setState(prev=>({...prev,favorites:prev.favorites.some(d=>d.bookId===drama.bookId)?prev.favorites.filter(d=>d.bookId!==drama.bookId):[drama,...prev.favorites]})),
  toggleLike:id=>setState(prev=>({...prev,likedIds:prev.likedIds.includes(id)?prev.likedIds.filter(x=>x!==id):[...prev.likedIds,id]})),
  toggleDownload:()=>toast('Le téléchargement est disponible depuis un épisode autorisé.'),
  recordProgress:(drama,episodeIndex,currentTime,duration)=>setState(prev=>({...prev,watchHistory:{...prev.watchHistory,[drama.bookId]:{drama,episodeIndex,currentTime,duration,updatedAt:Date.now()}}})),
  removeHistory:id=>setState(prev=>{const watchHistory={...prev.watchHistory};delete watchHistory[id];return {...prev,watchHistory};}),
  unlockEpisodeWithCoins,totalCoins:profile?.coins??0,episodeCost:settings.data?.episode_cost??EPISODE_UNLOCK_COST,vipFor,canWatch,setCustomApiKey:()=>{},
 }),[state,activeTab,detailDrama,playerTarget,episodeDrawerDrama,paywallTarget,unlockEpisodeWithCoins,profile,settings.data,vipFor,canWatch]);
 return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}
export function useAppStore(){const value=useContext(AppStoreContext);if(!value)throw new Error('AppStoreProvider missing');return value;}
