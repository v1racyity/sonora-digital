import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import { RefreshCw, Disc3, CheckCircle2, Clock3, AlertCircle, CalendarDays, Wallet, History } from 'lucide-react';

const statusNames={submitted:'Отправлен',in_review:'На проверке',needs_changes:'Нужны правки',approved:'Одобрен',delivered:'Доставлен',rejected:'Отклонён'};
const dateLabel=value=>value?new Date(value).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}):'—';

export default function ArtistAnalytics({user,section='stats'}){
 const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  const {data,error:e}=await supabase.from('release_submissions').select('id,track_title,release_type,status,release_date,created_at,updated_at,admin_comment,upc,upc_verified').eq('user_id',user.id).order('created_at',{ascending:false});
  if(e){setError('Не удалось загрузить аналитику: '+e.message);setRows([]);}else setRows(data||[]);
  setLoading(false);
 },[user.id]);
 useEffect(()=>{load();},[load]);
 const stats=useMemo(()=>({
  total:rows.length,delivered:rows.filter(x=>x.status==='delivered').length,
  active:rows.filter(x=>['submitted','in_review','approved'].includes(x.status)).length,
  changes:rows.filter(x=>x.status==='needs_changes').length,
  upcoming:rows.filter(x=>x.release_date&&x.release_date>new Date().toISOString().slice(0,10)&&x.status!=='rejected').length
 }),[rows]);
 return <section className="artist-analytics">
  <div className="artist-section-title"><h2>{section==='finance'?'ФИНАНСЫ':'СТАТИСТИКА И ИСТОРИЯ'}</h2><span>SONORALAB / {section==='finance'?'FINANCE':'ARTIST INSIGHTS'}</span></div>
  <div className="admin-list-head"><p>{section==='finance'?'Финансовая информация':'Сводка по твоим релизам'}</p><button onClick={load} disabled={loading}><RefreshCw size={14}/> Обновить</button></div>
  {error&&<p className="admin-error" role="alert">{error}</p>}
  {loading?<p className="admin-empty">Загружаем данные...</p>:section==='finance'?<div className="admin-detail artist-finance-empty">
   <Wallet size={28}/><h3>ФИНАНСОВЫЙ РАЗДЕЛ</h3>
   <p>Здесь будут отображаться начисления, отчёты дистрибьюторов и история выплат.</p>
   <p><b>Пока финансовых данных нет.</b> SonoraLab ещё не подключил подтверждённый реестр роялти и выплат, поэтому суммы и балансы не отображаются.</p>
   <span className="feature-disclaimer">Статистика прослушиваний и денежные начисления появятся только после получения отчётов от дистрибьюторов Freshtunes, РЕБУТ или других партнёров.</span>
  </div>:<>
   <div className="artist-analytics-grid" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:12,margin:"18px 0 28px"}}>
    <article className="admin-detail"><Disc3/><span>Всего заявок</span><strong>{stats.total}</strong></article>
    <article className="admin-detail"><CheckCircle2/><span>Доставлено</span><strong>{stats.delivered}</strong></article>
    <article className="admin-detail"><Clock3/><span>В работе</span><strong>{stats.active}</strong></article>
    <article className="admin-detail"><AlertCircle/><span>Нужны правки</span><strong>{stats.changes}</strong></article>
    <article className="admin-detail"><CalendarDays/><span>Предстоящие релизы</span><strong>{stats.upcoming}</strong></article>
   </div>
   <div className="release-list-head"><h3><History size={16}/> ИСТОРИЯ ИЗМЕНЕНИЙ</h3><span>{rows.length} записей</span></div>
   {!rows.length?<p className="admin-empty">История появится после отправки первого релиза.</p>:<div className="release-submission-list">{rows.map(row=><article className="release-submission" key={row.id}>
    <div className="release-cover-placeholder"><Disc3/></div>
    <div className="release-submission-info"><b>{row.track_title}</b><span>Создано: {dateLabel(row.created_at)}</span><span>Последнее обновление: {dateLabel(row.updated_at||row.created_at)}</span>{row.release_date&&<span>Дата выхода: {dateLabel(row.release_date)}</span>}{row.admin_comment&&<p>Комментарий команды: {row.admin_comment}</p>}</div>
    <div className="release-submission-side"><span className={'release-status status-'+row.status}>{statusNames[row.status]||row.status}</span>{row.status==='delivered'&&row.upc_verified&&row.upc&&<small>UPC: {row.upc}</small>}</div>
   </article>)}</div>}
  </>}
 </section>;
}
