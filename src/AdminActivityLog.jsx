import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { Activity, RefreshCw } from 'lucide-react';

const when=v=>v?new Date(v).toLocaleString('ru-RU',{dateStyle:'medium',timeStyle:'short'}):'';
export default function AdminActivityLog(){
 const [events,setEvents]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const load=async()=>{
  setLoading(true);setError('');
  const [releaseEvents,apps,tickets,bans,verification,news]=await Promise.all([
   supabase.from('release_status_events').select('id,release_id,user_id,old_status,new_status,changed_by,changed_at,release_submissions(track_title,artist_name)').order('changed_at',{ascending:false}).limit(40),
   supabase.from('artist_applications').select('id,artist_name,email,status,created_at').order('created_at',{ascending:false}).limit(20),
   supabase.from('support_tickets').select('id,subject,status,user_id,created_at,updated_at').order('updated_at',{ascending:false}).limit(20),
   supabase.from('user_bans').select('id,artist_name,reason,duration,banned_at,lifted_at').order('banned_at',{ascending:false}).limit(20),
   supabase.from('verification_requests').select('id,user_id,status,review_note,created_at,reviewed_at').order('created_at',{ascending:false}).limit(20),
   supabase.from('news_posts').select('id,title,published,created_at').order('created_at',{ascending:false}).limit(20)
  ]);
  const failure=[releaseEvents,apps,tickets,bans,verification,news].find(x=>x.error);
  if(failure)setError('Не все события удалось загрузить: '+failure.error.message);
  const items=[
   ...(releaseEvents.data||[]).map(x=>({id:'release-'+x.id,date:x.changed_at,kind:'release',title:'Изменён статус релиза',detail:(x.release_submissions?.artist_name||'Артист')+' — '+(x.release_submissions?.track_title||'Релиз'),status:(x.old_status||'—')+' → '+x.new_status})),
   ...(apps.data||[]).map(x=>({id:'application-'+x.id,date:x.created_at,kind:'application',title:'Новая заявка артиста',detail:x.artist_name+' · '+x.email,status:x.status})),
   ...(tickets.data||[]).map(x=>({id:'ticket-'+x.id,date:x.updated_at||x.created_at,kind:'support',title:'Обращение в поддержку',detail:x.subject,status:x.status})),
   ...(bans.data||[]).map(x=>({id:'ban-'+x.id,date:x.lifted_at||x.banned_at,kind:'ban',title:x.lifted_at?'Блокировка снята':'Выдана блокировка',detail:(x.artist_name||'Артист')+' · '+x.reason,status:x.duration})),
   ...(verification.data||[]).map(x=>({id:'verification-'+x.id,date:x.reviewed_at||x.created_at,kind:'verification',title:'Заявка на «Нотку»',detail:x.review_note||'Проверка профиля артиста',status:x.status})),
   ...(news.data||[]).map(x=>({id:'news-'+x.id,date:x.created_at,kind:'news',title:x.published?'Опубликована новость':'Сохранён черновик',detail:x.title,status:x.published?'Опубликовано':'Черновик'}))
  ].sort((a,b)=>new Date(b.date)-new Date(a.date));
  setEvents(items.slice(0,100));setLoading(false);
 };
 useEffect(()=>{load();},[]);
 return <section className="admin-activity-log">
  <div className="admin-overview-head"><div><span className="workspace-kicker">SONORALAB / ACTIVITY LOG</span><h2>ЖУРНАЛ СОБЫТИЙ</h2><p>Единая лента последних изменений в заявках, релизах, поддержке и кабинете.</p></div><button onClick={load} disabled={loading}><RefreshCw size={15}/> Обновить</button></div>
  {error&&<p className="admin-error" role="alert">{error}</p>}
  {loading?<p className="admin-empty">Собираем события...</p>:events.length?<div className="admin-activity-list">{events.map(e=><article key={e.id}><span className="admin-activity-icon"><Activity size={16}/></span><div><b>{e.title}</b><p>{e.detail}</p><small>{when(e.date)}</small></div><span className="admin-activity-status">{e.status}</span></article>)}</div>:<p className="admin-empty">Событий пока нет.</p>}
 </section>;
}
