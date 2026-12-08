import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { Check, Clock3, X, RefreshCw, Music2, Barcode, Sparkles } from 'lucide-react';

function isValidGTIN(value) {
  const digits = String(value || '').replace(/\s|-/g, '');
  if (!/^\d+$/.test(digits) || ![12,13,14].includes(digits.length)) return false;
  const body = digits.slice(0,-1).split('').reverse().map(Number);
  const sum = body.reduce((total,digit,index)=>total+digit*(index%2===0?3:1),0);
  return (10-(sum%10))%10===Number(digits.slice(-1));
}
const statusLabel = { submitted:'На рассмотрении', in_review:'На проверке', needs_changes:'Нужны правки', approved:'Одобрен', delivered:'Доставлен', rejected:'Отклонён' };
const aiLabels = { vocal:'Вокал', music:'Музыка / инструментал', lyrics:'Текст песни', cover:'Обложка', other:'Другое' };

export default function AdminReleases() {
  const [rows,setRows]=useState([]);
  const [assets,setAssets]=useState({});
  const [comments,setComments]=useState({});
  const [upcs,setUpcs]=useState({});
  const [expanded,setExpanded]=useState(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');

  const load=useCallback(async()=>{
    setLoading(true);setError('');
    const {data,error:queryError}=await supabase.from('release_submissions').select('*').order('created_at',{ascending:false});
    if(queryError){setError('Не удалось загрузить релизы: '+queryError.message);setLoading(false);return;}
    setRows(data||[]);
    const signed=await Promise.all((data||[]).map(async row=>{
      const [cover,audio]=await Promise.all([
        row.cover_path?supabase.storage.from('sonora-releases').createSignedUrl(row.cover_path,3600):Promise.resolve({data:null}),
        row.audio_path?supabase.storage.from('sonora-releases').createSignedUrl(row.audio_path,3600):Promise.resolve({data:null})
      ]);
      const tracks=await Promise.all((row.tracklist||[]).map(async track=>{
        if(!track.audio_path)return {...track,audio_url:''};
        const result=await supabase.storage.from('sonora-releases').createSignedUrl(track.audio_path,3600);
        return {...track,audio_url:result.data?.signedUrl||''};
      }));
      return [row.id,{cover:cover.data?.signedUrl||'',audio:audio.data?.signedUrl||'',tracks}];
    }));
    setAssets(Object.fromEntries(signed));setLoading(false);
  },[]);
  useEffect(()=>{load();},[load]);

  const changeStatus=async(row,status)=>{
    setBusy(true);setError('');
    const {error:updateError}=await supabase.from('release_submissions').update({
      status,admin_comment:comments[row.id]?.trim()||null,updated_at:new Date().toISOString()
    }).eq('id',row.id);
    if(updateError)setError('Не удалось изменить статус: '+updateError.message);else await load();
    setBusy(false);
  };
  const markDelivered=async row=>{
    const code=String(upcs[row.id]??row.upc??'').replace(/\s|-/g,'');
    if(!isValidGTIN(code)){setError('UPC/GTIN должен содержать 12, 13 или 14 цифр с правильной контрольной цифрой.');return;}
    setBusy(true);setError('');
    const {error:updateError}=await supabase.from('release_submissions').update({
      status:'delivered',upc:code,upc_verified:true,
      admin_comment:comments[row.id]?.trim()||row.admin_comment||null,updated_at:new Date().toISOString()
    }).eq('id',row.id);
    if(updateError)setError('Не удалось сохранить UPC и статус: '+updateError.message);else await load();
    setBusy(false);
  };

  const pending=rows.filter(r=>['submitted','in_review'].includes(r.status)).length;
  return <section className="admin-releases">
    <div className="admin-list-head"><h2>ПРИЁМ РЕЛИЗОВ · {pending} НА РАССМОТРЕНИИ</h2><button onClick={load} disabled={loading}><RefreshCw size={15}/> Обновить</button></div>
    {error&&<p className="admin-error" role="alert">{error}</p>}
    {loading?<p className="admin-empty">Загружаем релизы...</p>:rows.length===0?<p className="admin-empty">Отправленных релизов пока нет.</p>:
      <div className="admin-applications">{rows.map(row=><article className="admin-application" key={row.id}>
        <button className="admin-application-main release-admin-main" onClick={()=>setExpanded(expanded===row.id?null:row.id)}>
          <span className="admin-artist">{row.track_title}</span><span className="admin-email">{row.artist_name} · {row.genre}</span>
          <span className={'admin-status release-admin-status '+row.status}>{statusLabel[row.status]||row.status}</span>
        </button>
        {expanded===row.id&&<div className="admin-detail release-admin-detail">
          {assets[row.id]?.cover?<img className="admin-release-cover" src={assets[row.id].cover} alt={'Обложка '+row.track_title}/>:<div className="release-cover-placeholder"><Music2/></div>}
          <div className="release-admin-grid">
            <div><small>АРТИСТ</small><p>{row.artist_name}</p></div><div><small>НАЗВАНИЕ РЕЛИЗА</small><p>{row.track_title}</p></div>
            <div><small>ТИП</small><p>{row.release_type==='single'?'Сингл':row.release_type==='ep'?'EP':'Альбом'}</p></div>
            <div><small>ВЕРСИЯ</small><p>{row.version||'—'}</p></div><div><small>ЖАНР / ЯЗЫК</small><p>{row.genre} · {row.language||'—'}</p></div>
            <div><small>ДАТА РЕЛИЗА</small><p>{row.release_date||'Не указана'}</p></div>
            <div><small>UPC / GTIN</small><p>{row.upc||'Ещё не присвоен'}{row.upc_verified?' · формат проверен':''}</p></div>
            <div><small>ОТПРАВЛЕН</small><p>{new Date(row.created_at).toLocaleString('ru-RU')}</p></div>
            <div className="release-admin-notes"><small>КОММЕНТАРИЙ АРТИСТА</small><p>{row.notes||'Нет комментария'}</p></div>
          </div>
          <section className="release-admin-tracklist">
            <h3>ТРЕК-ЛИСТ · {(row.tracklist||[]).length||1}</h3>
            {(row.tracklist||[]).length?row.tracklist.map((track,index)=><div className="release-admin-track" key={track.track_number||index}>
              <div><b>{String(track.track_number||index+1).padStart(2,'0')} · {track.title}</b><span>{track.featuring?'Featuring: '+track.featuring+' · ':''}ISRC: {track.isrc||'—'}</span></div>
              {assets[row.id]?.tracks?.[index]?.audio_url&&<audio controls preload="none" src={assets[row.id].tracks[index].audio_url}/>}
            </div>):<div className="release-admin-track"><div><b>{row.track_title}</b><span>ISRC: {row.isrc||'—'}</span></div>{assets[row.id]?.audio&&<audio controls preload="none" src={assets[row.id].audio}/>}</div>}
          </section>
          <section className="release-admin-ai">
            <h3><Sparkles size={16}/> AI DISCLOSURE</h3>
            {row.ai_used?<><b>ИИ использовался</b><p>{(row.ai_components||[]).map(key=>aiLabels[key]||key).join(' · ')||'Категории не указаны'}</p></>:<p>Артист указал, что ИИ не использовался.</p>}
          </section>
          <label className="release-admin-comment">UPC / GTIN ПОСЛЕ ВЫХОДА РЕЛИЗА<input className="release-upc-input" inputMode="numeric" value={upcs[row.id]??row.upc??''} onChange={e=>setUpcs(old=>({...old,[row.id]:e.target.value}))} placeholder="12, 13 или 14 цифр"/><span>Проверяется длина и контрольная цифра. Это не проверка в базе GS1.</span></label>
          <label className="release-admin-comment">КОММЕНТАРИЙ АДМИНИСТРАЦИИ<textarea rows="3" value={comments[row.id]??row.admin_comment??''} onChange={e=>setComments(old=>({...old,[row.id]:e.target.value}))} placeholder="Например: исправить обложку или метаданные"/></label>
          <div className="admin-actions release-admin-actions">
            <button className="admin-approve" disabled={busy} onClick={()=>changeStatus(row,'approved')}><Check size={15}/> Одобрить</button>
            <button className="admin-review" disabled={busy} onClick={()=>changeStatus(row,'in_review')}><Clock3 size={15}/> На проверке</button>
            <button className="admin-fix" disabled={busy} onClick={()=>changeStatus(row,'needs_changes')}>Нужны правки</button>
            <button className="admin-reject" disabled={busy} onClick={()=>changeStatus(row,'rejected')}><X size={15}/> Отклонить</button>
            <button className="admin-approve" disabled={busy} onClick={()=>markDelivered(row)}><Barcode size={15}/> Доставлен + проверить UPC</button>
          </div>
        </div>}
      </article>)}</div>}
  </section>;
}
