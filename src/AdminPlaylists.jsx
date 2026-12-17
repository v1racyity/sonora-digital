import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { Plus, Music2, RefreshCw, ListMusic, Eye, EyeOff, Trash2 } from 'lucide-react';

export default function AdminPlaylists() {
  const [playlists,setPlaylists]=useState([]);
  const [releases,setReleases]=useState([]);
  const [selected,setSelected]=useState('');
  const [track,setTrack]=useState('');
  const [name,setName]=useState('');
  const [description,setDescription]=useState('');
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  const load=useCallback(async()=>{
    setLoading(true);setError('');
    const [p,r]=await Promise.all([
      supabase.from('sonora_playlists').select('*,sonora_playlist_tracks(id,release_id,track_title,artist_name)').order('created_at',{ascending:false}),
      supabase.from('release_submissions').select('id,track_title,artist_name,genre,status').in('status',['approved','delivered']).order('created_at',{ascending:false})
    ]);
    if(p.error||r.error)setError('Не удалось загрузить плейлисты или одобренный каталог. Проверь SQL-миграцию Supabase.');
    else{
      setPlaylists(p.data||[]);
      setReleases(r.data||[]);
      if(!selected&&p.data?.[0])setSelected(p.data[0].id);
      if(selected&&!(p.data||[]).some(item=>item.id===selected))setSelected(p.data?.[0]?.id||'');
    }
    setLoading(false);
  },[selected]);

  useEffect(()=>{load();},[load]);

  const create=async(e)=>{
    e.preventDefault();
    if(!name.trim())return;
    setBusy(true);setError('');setNotice('');
    const {data:userData}=await supabase.auth.getUser();
    const {data,error:e1}=await supabase.from('sonora_playlists')
      .insert({name:name.trim(),description:description.trim()||null,created_by:userData.user?.id,is_published:false})
      .select().single();
    if(e1)setError(e1.message);
    else{setName('');setDescription('');setSelected(data.id);setNotice('Черновик плейлиста создан. Опубликуй его, когда подборка будет готова.');await load();}
    setBusy(false);
  };

  const add=async()=>{
    const r=releases.find(x=>x.id===track);
    if(!selected||!r)return;
    setBusy(true);setError('');setNotice('');
    const {error:e}=await supabase.from('sonora_playlist_tracks').insert({playlist_id:selected,release_id:r.id,track_title:r.track_title,artist_name:r.artist_name,cover_path:null});
    if(e)setError(e.code==='23505'?'Этот трек уже добавлен.':e.message);
    else{setTrack('');setNotice('Трек добавлен в плейлист.');await load();}
    setBusy(false);
  };

  const remove=async(id)=>{
    if(!window.confirm('Убрать этот трек из плейлиста?'))return;
    setBusy(true);setError('');
    const {error:e}=await supabase.from('sonora_playlist_tracks').delete().eq('id',id);
    if(e)setError(e.message);else{setNotice('Трек удалён из подборки.');await load();}
    setBusy(false);
  };

  const togglePublished=async()=>{
    if(!current)return;
    const next=!current.is_published;
    if(next&&!current.sonora_playlist_tracks?.length){setError('Добавь хотя бы один трек перед публикацией.');return;}
    setBusy(true);setError('');setNotice('');
    const {error:e}=await supabase.from('sonora_playlists').update({is_published:next}).eq('id',current.id);
    if(e)setError(e.message);
    else{setNotice(next?'Плейлист опубликован и появился в кабинетах артистов.':'Плейлист снят с публикации и скрыт от артистов.');await load();}
    setBusy(false);
  };

  const deletePlaylist=async()=>{
    if(!current||!window.confirm('Удалить плейлист целиком? Это также удалит список треков внутри него.'))return;
    setBusy(true);setError('');setNotice('');
    const {error:e}=await supabase.from('sonora_playlists').delete().eq('id',current.id);
    if(e)setError(e.message);
    else{setSelected('');setNotice('Плейлист удалён.');await load();}
    setBusy(false);
  };

  const current=playlists.find(p=>p.id===selected);

  return <section className="admin-releases">
    <div className="admin-list-head"><h2>ПЛЕЙЛИСТЫ SONORALAB</h2><button onClick={load} disabled={loading}><RefreshCw size={15}/> Обновить</button></div>
    {error&&<p className="admin-error" role="alert">{error}</p>}
    {notice&&<p className="artist-success" role="status">{notice}</p>}
    <form onSubmit={create} className="release-submit-form" style={{marginBottom:22}}>
      <h3>СОЗДАТЬ ПЛЕЙЛИСТ</h3>
      <label>Название<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="SonoraLab Selection"/></label>
      <label>Описание<textarea rows="2" maxLength={500} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Описание подборки"/></label>
      <button className="button button-dark" disabled={busy||!name.trim()}><Plus size={15}/> Создать черновик</button>
    </form>
    {loading?<p className="admin-empty">Загружаем...</p>:playlists.length===0?<p className="admin-empty">Создай первый плейлист.</p>:<>
      <label>Плейлист<select value={selected} onChange={e=>setSelected(e.target.value)}>{playlists.map(p=><option key={p.id} value={p.id}>{p.name} · {p.is_published?'опубликован':'черновик'}</option>)}</select></label>
      {current&&<div className="admin-detail" style={{marginTop:14}}>
        <div className="admin-list-head"><h3><ListMusic size={17}/> {current.name}</h3><span className={'admin-status '+(current.is_published?'approved':'pending')}>{current.is_published?'Опубликован':'Черновик'}</span></div>
        <p>{current.description||'Подборка SonoraLab'}</p>
        <div className="admin-actions">
          <button className={current.is_published?'admin-review':'admin-approve'} disabled={busy} onClick={togglePublished}>{current.is_published?<><EyeOff size={15}/> Снять с публикации</>:<><Eye size={15}/> Опубликовать</>}</button>
          <button className="admin-reject" disabled={busy} onClick={deletePlaylist}><Trash2 size={15}/> Удалить плейлист</button>
        </div>
        <label>Добавить одобренный релиз<select value={track} onChange={e=>setTrack(e.target.value)}><option value="">Выбери релиз</option>{releases.map(r=><option key={r.id} value={r.id}>{r.artist_name} — {r.track_title} ({r.status==='delivered'?'Доставлен':'Одобрен'})</option>)}</select></label>
        <button className="button button-dark" disabled={busy||!track} onClick={add}><Plus size={15}/> Добавить трек</button>
        <div className="verification-list">{(current.sonora_playlist_tracks||[]).map(t=><article className="verification-row" key={t.id}><div className="verification-artist-avatar"><Music2 size={18}/></div><div className="verification-artist-info"><b>{t.track_title}</b><span>{t.artist_name}</span></div><button className="verification-remove" disabled={busy} onClick={()=>remove(t.id)}>Убрать</button></article>)}</div>
        {!(current.sonora_playlist_tracks||[]).length&&<p className="admin-empty">В плейлисте пока нет треков.</p>}
        {!releases.length&&<p className="feature-disclaimer">В каталоге пока нет одобренных или доставленных релизов. Отправленные на проверку треки здесь не показываются.</p>}
      </div>}
    </>}
  </section>;
}
