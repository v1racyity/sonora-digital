import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { RefreshCw, Plus, Radio, Wallet, FileText, Users, ShieldCheck } from 'lucide-react';

const tabs = [
  ['delivery','Доставка',Radio],['finance','Роялти и выплаты',Wallet],
  ['contracts','Договоры',FileText],['ar','A&R',Users],['checks','Проверки',ShieldCheck]
];
const date = v => v ? new Date(v).toLocaleDateString('ru-RU') : '—';

export default function AdminDistribution(){
 const [tab,setTab]=useState('delivery'),[rows,setRows]=useState([]),[artists,setArtists]=useState([]),[releases,setReleases]=useState([]);
 const [loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [form,setForm]=useState({});
 const set=(k,v)=>setForm(p=>({...p,[k]:v}));
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  const [a,r]=await Promise.all([
   supabase.from('artist_profiles').select('user_id,artist_name').order('artist_name'),
   supabase.from('release_submissions').select('id,user_id,artist_name,track_title').order('created_at',{ascending:false})
  ]);
  if(a.error||r.error){setError('Не удалось загрузить артистов или каталог релизов.');}
  else {setArtists(a.data||[]);setReleases(r.data||[]);}
  const table={delivery:'release_platform_deliveries',finance:'royalty_statements',contracts:'artist_contracts',ar:'ar_candidates',checks:'release_validation_checks'}[tab];
  const q=await supabase.from(table).select('*').order('created_at',{ascending:false}).limit(150);
  if(q.error)setError('Ошибка загрузки раздела: '+q.error.message);else setRows(q.data||[]);
  setLoading(false);
 },[tab]);
 useEffect(()=>{load();},[load]);
 const save=async(e)=>{
  e.preventDefault();setBusy(true);setError('');setNotice('');
  let table,payload;
  if(tab==='ar'){table='ar_candidates';payload={artist_name:form.artist_name?.trim(),contact_email:form.contact_email||null,source:form.source||'Входящая заявка',stage:form.stage||'new',rating:form.rating?Number(form.rating):null,notes:form.notes||null};}
  else if(tab==='delivery'){table='release_platform_deliveries';const rel=releases.find(x=>x.id===form.release_id);payload={release_id:form.release_id,user_id:rel?.user_id,platform:form.platform,status:form.status||'pending',store_url:form.store_url||null,external_release_id:form.external_release_id||null,notes:form.notes||null};}
  else if(tab==='finance'){table='royalty_statements';payload={user_id:form.user_id,release_id:form.release_id||null,period_start:form.period_start,period_end:form.period_end,source:form.source||'Импорт отчёта',currency:(form.currency||'RUB').toUpperCase(),gross_amount:Number(form.gross_amount||0),deductions:Number(form.deductions||0),net_amount:Number(form.net_amount||0),report_reference:form.report_reference||null,notes:form.notes||null};}
  else if(tab==='contracts'){table='artist_contracts';payload={user_id:form.user_id,title:form.title?.trim(),contract_type:form.contract_type||'distribution',status:form.status||'draft',storage_path:form.storage_path||null,notes:form.notes||null};}
  else {setError('Записи проверок создаются системой проверки релизов.');setBusy(false);return;}
  const {error:insertError}=await supabase.from(table).insert(payload);
  if(insertError)setError('Не удалось сохранить: '+insertError.message);else{setNotice('Запись добавлена.');setForm({});await load();}
  setBusy(false);
 };
 const updateStatus=async(row,status)=>{
  const table=tab==='delivery'?'release_platform_deliveries':tab==='finance'?'artist_payouts':tab==='contracts'?'artist_contracts':'ar_candidates';
  const patch=tab==='delivery'?{status,updated_at:new Date().toISOString()}:tab==='contracts'?{status,updated_at:new Date().toISOString()}:tab==='ar'?{stage:status,updated_at:new Date().toISOString()}:{status,processed_at:status==='paid'?new Date().toISOString():null};
  const {error:e}=await supabase.from(table).update(patch).eq('id',row.id);
  if(e)setError('Не удалось изменить статус: '+e.message);else await load();
 };
 const artistSelect=<select required value={form.user_id||''} onChange={e=>set('user_id',e.target.value)}><option value="">Выбери артиста</option>{artists.map(a=><option key={a.user_id} value={a.user_id}>{a.artist_name}</option>)}</select>;
 const releaseSelect=<select value={form.release_id||''} onChange={e=>set('release_id',e.target.value)}><option value="">Без привязки к релизу</option>{releases.map(r=><option key={r.id} value={r.id}>{r.artist_name} — {r.track_title}</option>)}</select>;
 return <section className="admin-feature-panel">
  <div className="artist-section-title"><h2>DISTRIBUTION SYSTEM</h2><span>SONORALAB / OPERATIONS</span></div>
  <p className="verification-intro">Единый центр доставки, финансовых отчётов, договоров, A&R и контроля качества. Данные вводятся администрацией или импортируются из подтверждённых отчётов партнёров.</p>
  <div className="admin-feature-tabs">{tabs.map(([key,label,Icon])=><button key={key} className={tab===key?'active':''} onClick={()=>{setTab(key);setForm({});setNotice('');}}><Icon size={15}/>{label}</button>)}</div>
  <div className="admin-list-head"><b>{tabs.find(x=>x[0]===tab)?.[1]}</b><button onClick={load} disabled={loading}><RefreshCw size={14}/> Обновить</button></div>
  {error&&<p className="admin-error" role="alert">{error}</p>}{notice&&<p className="artist-success">{notice}</p>}
  {tab!=='checks'&&<form className="admin-notification-form" onSubmit={save}>
   {tab==='ar'?<><label>Имя артиста<input required value={form.artist_name||''} onChange={e=>set('artist_name',e.target.value)}/></label><label>Email<input type="email" value={form.contact_email||''} onChange={e=>set('contact_email',e.target.value)}/></label><label>Источник<input value={form.source||''} onChange={e=>set('source',e.target.value)} placeholder="Заявка, рекомендация, scouting"/></label><label>Этап<select value={form.stage||'new'} onChange={e=>set('stage',e.target.value)}><option value="new">Новый</option><option value="listening">Прослушивание</option><option value="shortlisted">Шорт-лист</option><option value="contacted">Связались</option><option value="negotiation">Переговоры</option><option value="signed">Подписан</option><option value="declined">Отказ</option></select></label><label>Оценка 1–5<input type="number" min="1" max="5" value={form.rating||''} onChange={e=>set('rating',e.target.value)}/></label><label>Заметки<textarea value={form.notes||''} onChange={e=>set('notes',e.target.value)}/></label></>
   :tab==='delivery'?<><label>Релиз{releaseSelect}</label><label>Площадка<input required value={form.platform||''} onChange={e=>set('platform',e.target.value)} placeholder="Spotify, Apple Music, Яндекс Музыка…"/></label><label>Статус<select value={form.status||'pending'} onChange={e=>set('status',e.target.value)}>{['pending','sent','processing','accepted','live','rejected','failed','takedown'].map(s=><option key={s} value={s}>{s}</option>)}</select></label><label>Ссылка на релиз<input type="url" value={form.store_url||''} onChange={e=>set('store_url',e.target.value)}/></label><label>ID на площадке<input value={form.external_release_id||''} onChange={e=>set('external_release_id',e.target.value)}/></label><label>Заметки<textarea value={form.notes||''} onChange={e=>set('notes',e.target.value)}/></label></>
   :tab==='finance'?<><label>Артист{artistSelect}</label><label>Релиз (необязательно){releaseSelect}</label><label>Период с<input type="date" required value={form.period_start||''} onChange={e=>set('period_start',e.target.value)}/></label><label>Период по<input type="date" required value={form.period_end||''} onChange={e=>set('period_end',e.target.value)}/></label><label>Источник отчёта<input required value={form.source||''} onChange={e=>set('source',e.target.value)} placeholder="Freshtunes / РЕБУТ"/></label><label>Валюта<input maxLength="3" value={form.currency||'RUB'} onChange={e=>set('currency',e.target.value)}/></label><label>Начислено<input type="number" step="0.01" value={form.gross_amount||''} onChange={e=>set('gross_amount',e.target.value)}/></label><label>Удержания<input type="number" step="0.01" value={form.deductions||''} onChange={e=>set('deductions',e.target.value)}/></label><label>К выплате<input required type="number" step="0.01" value={form.net_amount||''} onChange={e=>set('net_amount',e.target.value)}/></label><label>Номер отчёта<input value={form.report_reference||''} onChange={e=>set('report_reference',e.target.value)}/></label></>
   :<><label>Артист{artistSelect}</label><label>Название договора<input required value={form.title||''} onChange={e=>set('title',e.target.value)}/></label><label>Тип<select value={form.contract_type||'distribution'} onChange={e=>set('contract_type',e.target.value)}><option value="distribution">Дистрибуция</option><option value="license">Лицензионный</option><option value="artist">Артистический</option><option value="other">Другой</option></select></label><label>Статус<select value={form.status||'draft'} onChange={e=>set('status',e.target.value)}><option value="draft">Черновик</option><option value="sent">Отправлен</option><option value="signed">Подписан</option></select></label><label>Путь к файлу в защищённом хранилище<input value={form.storage_path||''} onChange={e=>set('storage_path',e.target.value)} placeholder="contracts/…"/></label><label>Заметки<textarea value={form.notes||''} onChange={e=>set('notes',e.target.value)}/></label></>}
   <button className="button button-dark" disabled={busy}><Plus size={15}/> Добавить запись</button>
  </form>}
  {loading?<p className="admin-empty">Загружаем…</p>:!rows.length?<p className="admin-empty">Записей пока нет. Добавь первую запись или импортируй отчёт партнёра.</p>:<div className="admin-applications">{rows.map(row=><article className="admin-application" key={row.id}><div className="admin-application-main"><span className="admin-artist">{row.artist_name||row.platform||row.title||row.source||row.check_key||'Запись'}</span><span className="admin-email">{row.track_title||row.period_start&&('Период: '+date(row.period_start)+' — '+date(row.period_end))||row.contact_email||row.message||row.status||''}</span><span className="admin-status">{row.status||row.stage||'Проверка'}</span>{row.net_amount!=null&&<b>{Number(row.net_amount).toFixed(2)} {row.currency}</b>}{row.store_url&&<a href={row.store_url} target="_blank" rel="noreferrer">Открыть площадку</a>}{row.notes&&<p>{row.notes}</p>}
  {tab==='delivery'&&<div className="admin-actions">{['sent','processing','accepted','live','failed','takedown'].map(s=><button key={s} disabled={busy} onClick={()=>updateStatus(row,s)}>{s}</button>)}</div>}
  {tab==='ar'&&<div className="admin-actions">{['listening','shortlisted','contacted','negotiation','signed','declined'].map(s=><button key={s} onClick={()=>updateStatus(row,s)}>{s}</button>)}</div>}
  </div></article>)}</div>}
 </section>;
}
