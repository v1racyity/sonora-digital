import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { RefreshCw, Radio, Wallet, FileText } from 'lucide-react';

const tabs=[['delivery','Доставка',Radio],['finance','Начисления',Wallet],['contracts','Договоры',FileText]];
const d=v=>v?new Date(v).toLocaleDateString('ru-RU'):'—';
export default function ArtistDistribution({user}){
 const [tab,setTab]=useState('delivery'),[rows,setRows]=useState([]),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  const table=tab==='delivery'?'release_platform_deliveries':tab==='finance'?'royalty_statements':'artist_contracts';
  let q=supabase.from(table).select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(100);
  const {data,error:e}=await q;
  if(e){setError('Не удалось загрузить данные: '+e.message);setRows([]);}else setRows(data||[]);
  setLoading(false);
 },[tab,user.id]);
 useEffect(()=>{load();},[load]);
 return <section className="admin-feature-panel">
  <div className="artist-section-title"><h2>МОЯ ДИСТРИБУЦИЯ</h2><span>SONORALAB / DISTRIBUTION</span></div>
  <div className="admin-feature-tabs">{tabs.map(([key,label,Icon])=><button key={key} className={tab===key?'active':''} onClick={()=>setTab(key)}><Icon size={15}/>{label}</button>)}</div>
  <div className="admin-list-head"><b>{tabs.find(x=>x[0]===tab)[1]}</b><button onClick={load} disabled={loading}><RefreshCw size={14}/> Обновить</button></div>
  {error&&<p className="admin-error" role="alert">{error}</p>}
  {loading?<p className="admin-empty">Загружаем…</p>:!rows.length?<p className="admin-empty">{tab==='delivery'?'Статусы доставки появятся после внесения данных администрацией или дистрибьютором.':tab==='finance'?'Финансовые начисления появятся после импорта подтверждённых отчётов.':'Договоры появятся здесь после того, как команда SonoraLab добавит их в кабинет.'}</p>:
  <div className="release-submission-list">{rows.map(row=><article className="release-submission" key={row.id}>
   <div className="release-submission-info"><b>{tab==='delivery'?row.platform:tab==='finance'?row.source:row.title}</b>
    <span>{tab==='delivery'?row.status:tab==='finance'?'Период: '+d(row.period_start)+' — '+d(row.period_end):'Версия '+row.version+' · '+row.contract_type}</span>
    {tab==='delivery'&&row.store_url&&<a href={row.store_url} target="_blank" rel="noreferrer">Открыть релиз на площадке</a>}
    {tab==='finance'&&<strong>{Number(row.net_amount||0).toFixed(2)} {row.currency}</strong>}
    {tab==='contracts'&&<span>Статус: {row.status}</span>}
    {row.notes&&<p>{row.notes}</p>}
   </div>
  </article>)}</div>}
 </section>;
}
