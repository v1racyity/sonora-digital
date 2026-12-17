import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { Plus, Music2, RefreshCw, ListMusic } from 'lucide-react';

export default function AdminPlaylists() {
  const [playlists,setPlaylists]=useState([]),[releases,setReleases]=useState([]),[selected,setSelected]=useState(''),[track,setTrack]=useState(''),[name,setName]=useState(''),[description,setDescription]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const load=useCallback(async()=>{
    setLoading(true);setError('');
    const [p,r]=await Promise.all([supabase.from('sonora_playlists').select('*,sonora_playlist_tracks(id,release_id,track_title,artist_name)').order('created_at',{ascending:false}),supabase.from('release_submissions').select('id,track_title,artist_name,genre,status').neq('status','rejected').order('created_at',{ascending:false})]);
    if(p.error||r.error)setError('Не удалось загрузить плейлисты или каталог. Проверь SQL-миграцию Supabase.');
    else{setPlaylists(p.data||[]);setReleases(r.data||[]);if(!selected&&p.data?.[0])setSelected(p.data[0].id);}
    setLoading(false);
  },[selected]);
  useEffect(()=>{load();},[load]);
  const create=async(e)=>{e.preventDefault();if(!name.trim())return;setBusy(true);setError('');const {data:userData}=await supabase.auth.getUser();const {data,error:e1}=await supabase.from('sonora_playlists').insert({name:name.trim(),description:description.trim()||null,created_by:userData.user?.id}).select().single();if(e1)setError(e1.message);else{setName('');setDescription('');setSelected(data.id);await load();}setBusy(false);};
  const add=async()=>{const r=releases.find(x=>x.id===track);if(!selected||!r)return;setBusy(true);setError('');const {error:e}=await supabase.from('sonora_playlist_tracks').insert({playlist_id:selected,release_id:r.id,track_title:r.track_title,artist_name:r.artist_name,cover_path:null});if(e)setError(e.code==='23505'?'Этот трек уже добавлен.':e.message);else{setTrack('');await load();}setBusy(false);};
  const remove=async(id)=>{setBusy(true);const {error:e}=await supabase.from('sonora_playlist_tracks').delete().eq('id',id);if(e)setError(e.message);else await load();setBusy(false);};
  const current=playlists.find(p=>p.id===selected);
  return <section className="admin-releases"><div className="admin-list-head"><h2>ПЛЕЙЛИСТЫ SONORALAB</h2><button onClick={load} disabled={loading}><RefreshCw size={15}/> Обновить</button></div>
    {error&&<p className="admin-error" role="alert">{error}</p>}
    <form onSubmit={create} className="release-submit-form" style={{marginBottom:22}}><h3>СОЗДАТЬ ПЛЕЙЛИСТ</h3><label>Название<input required value={name} onChange={e=>setName(e.target.value)} placeholder="SonoraLab Selection"/></label><label>Описание<textarea rows="2" value={description} onChange={e=>setDescription(e.target.value)} placeholder="Описание подборки"/></label><button className="button button-dark" disabled={busy}><Plus size={15}/> Создать плейлист</button></form>
    {loading?<p className="admin-empty">Загружаем...</p>:playlists.length===0?<p className="admin-empty">Создай первый плейлист.</p>:<><label>Плейлист<select value={selected} onChange={e=>setSelected(e.target.value)}>{playlists.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>{current&&<div className="admin-detail" style={{marginTop:14}}><h3><ListMusic size={17}/> {current.name}</h3><p>{current.description||'Подборка SonoraLab'}</p><label>Добавить трек<select value={track} onChange={e=>setTrack(e.target.value)}><option value="">Выбери релиз</option>{releases.map(r=><option key={r.id} value={r.id}>{r.artist_name} — {r.track_title}</option>)}</select></label><button className="button button-dark" disabled={busy||!track} onClick={add}><Plus size={15}/> Добавить трек</button><div className="verification-list">{(current.sonora_playlist_tracks||[]).map(t=><article className="verification-row" key={t.id}><div className="verification-artist-avatar"><Music2 size={18}/></div><div className="verification-artist-info"><b>{t.track_title}</b><span>{t.artist_name}</span></div><button className="verification-remove" disabled={busy} onClick={()=>remove(t.id)}>Убрать</button></article>)}</div>{!(current.sonora_playlist_tracks||[]).length&&<p className="admin-empty">В плейлисте пока нет треков.</p>}</div>}</>}
  </section>;
}