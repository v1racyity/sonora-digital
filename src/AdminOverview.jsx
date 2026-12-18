import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { AlertTriangle, ArrowUpRight, CalendarDays, CheckCircle2, Clock3, Disc3, Headphones, RefreshCw, Users } from 'lucide-react';

const labels={submitted:'Отправлен',in_review:'На проверке',needs_changes:'Нужны исправления',approved:'Одобрен',delivered:'Доставлен',rejected:'Отклонён'};
const date=v=>v?new Date(v).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'}):'—';

export default function AdminOverview({onNavigate}){
 const [data,setData]=useState({artists:0,applications:0,pending:0,releases:0,review:0,attention:0,tickets:0,checks:0,recent:[]});
 const [loading,setLoading]=useState(true),[error,setError]=useState('');
 const load=async()=>{
  setLoading(true);setError('');
  const [artists,apps,releases,tickets,checks]=await Promise.all([
   supabase.from('artist_profiles').select('user_id',{count:'exact',head:true}),
   supabase.from('artist_applications').select('id,status',{count:'exact'}),
   supabase.from('release_submissions').select('id,artist_name,track_title,status,release_date,created_at',{count:'exact'}).order('created_at',{ascending:false}).limit(100),
   supabase.from('support_tickets').select('id,status',{count:'exact'}).neq('status','resolved'),
   supabase.from('release_validation_checks').select('id,status').in('status',['warning','failed','manual_review'])
  ]);
  const failed=[artists,apps,releases,tickets,checks].find(x=>x.error);
  if(failed){setError('Не удалось загрузить все показатели Control Room: '+failed.error.message);}
  setData({
   artists:artists.count||0,applications:apps.count||0,
   pending:(apps.data||[]).filter(x=>x.status==='pending').length,
   releases:releases.count||0,
   review:(releases.data||[]).filter(x=>['submitted','in_review'].includes(x.status)).length,
   attention:(releases.data||[]).filter(x=>x.status==='needs_changes'||x.status==='rejected').length+(checks.data||[]).length,
   tickets:tickets.count||0,checks:checks.data?.length||0,recent:releases.data||[]
  });
  setLoading(false);
 };
 useEffect(()=>{load();},[]);
 return <section className="admin-overview">
  <div className="admin-overview-head"><div><span className="workspace-kicker">SONORALAB / CONTROL ROOM</span><h2>ОБЗОР ЛЕЙБЛА</h2><p>Ключевые показатели и задачи, которые требуют внимания команды.</p></div><button onClick={load} disabled={loading}><RefreshCw size={15}/> Обновить</button></div>
  {error&&<p className="admin-error" role="alert">{error}</p>}
  <div className="admin-overview-metrics">
   <article><Users/><span>Артисты</span><b>{loading?'—':data.artists}</b></article>
   <article><Clock3/><span>Заявки ожидают</span><b>{loading?'—':data.pending}</b></article>
   <article><Disc3/><span>Релизы в работе</span><b>{loading?'—':data.review}</b></article>
   <article><AlertTriangle/><span>Требуют внимания</span><b>{loading?'—':data.attention}</b></article>
   <article><Headphones/><span>Открытые обращения</span><b>{loading?'—':data.tickets}</b></article>
  </div>
  <div className="admin-overview-actions">
   <button onClick={()=>onNavigate('applications')}><Users/> Заявки артистов <ArrowUpRight/></button>
   <button onClick={()=>onNavigate('releases')}><Disc3/> Модерация релизов <ArrowUpRight/></button>
   <button onClick={()=>onNavigate('support')}><Headphones/> Центр поддержки <ArrowUpRight/></button>
   <button onClick={()=>onNavigate('activity')}><CalendarDays/> Журнал событий <ArrowUpRight/></button>
  </div>
  <div className="admin-overview-recent"><div className="admin-overview-section-head"><div><span className="workspace-kicker">LATEST UPDATES</span><h3>ПОСЛЕДНИЕ РЕЛИЗЫ</h3></div><button onClick={()=>onNavigate('releases')}>Открыть каталог <ArrowUpRight size={14}/></button></div>
   {loading?<p className="admin-empty">Загружаем...</p>:data.recent.length?data.recent.slice(0,7).map(r=><article key={r.id}><div><b>{r.track_title}</b><span>{r.artist_name||'Артист'} · {date(r.created_at)}</span></div><span className={'release-status status-'+r.status}>{labels[r.status]||r.status}</span></article>):<p className="admin-empty">Релизов пока нет.</p>}
  </div>
 </section>;
}
