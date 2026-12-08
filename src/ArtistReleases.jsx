import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { ArrowUpRight, Disc3, Upload, Music2, RefreshCw, FileAudio, Image as ImageIcon, Copy, CheckCircle2, Plus, Trash2, Sparkles } from 'lucide-react';

const emptyTrack = () => ({ title:'', featuring:'', isrc:'', audio:null });
const initial = { release_title:'', version:'', genre:'', language:'', release_type:'single', release_date:'', notes:'' };
const labels = { submitted:'Отправлен', in_review:'На проверке', needs_changes:'Нужны правки', approved:'Одобрен', delivered:'Доставлен', rejected:'Отклонён' };

function ext(file, fallback) {
  const part = file?.name?.split('.').pop()?.toLowerCase();
  return part && part.length < 8 ? part : fallback;
}
function isSupportedAudio(file) {
  return ['wav','flac','mp3','m4a'].includes(ext(file,'')) ||
    ['audio/wav','audio/x-wav','audio/flac','audio/mpeg','audio/mp3','audio/mp4','audio/x-m4a','audio/m4a'].includes((file?.type || '').toLowerCase());
}
function audioContentType(file) {
  return ({wav:'audio/wav',flac:'audio/flac',mp3:'audio/mpeg',m4a:'audio/mp4'})[ext(file,'')] || file.type || 'application/octet-stream';
}
function isValidGTIN(value) {
  const digits = String(value || '').replace(/\s|-/g, '');
  if (!/^\d+$/.test(digits) || ![12,13,14].includes(digits.length)) return false;
  const body = digits.slice(0,-1).split('').reverse().map(Number);
  const sum = body.reduce((total,digit,index)=>total+digit*(index%2===0?3:1),0);
  return (10-(sum%10))%10===Number(digits.slice(-1));
}

export default function ArtistReleases({ user, profile }) {
  const [form,setForm] = useState(initial);
  const [cover,setCover] = useState(null);
  const [tracks,setTracks] = useState([emptyTrack()]);
  const [aiUsed,setAiUsed] = useState(false);
  const [aiComponents,setAiComponents] = useState([]);
  const [rows,setRows] = useState([]);
  const [covers,setCovers] = useState({});
  const [audioUrls,setAudioUrls] = useState({});
  const [loading,setLoading] = useState(true);
  const [sending,setSending] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [showForm,setShowForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error: loadError } = await supabase.from('release_submissions').select('*')
        .eq('user_id',user.id).order('created_at',{ascending:false});
      if (loadError) throw loadError;
      setRows(data || []);
      const entries = await Promise.all((data || []).map(async row => {
        const [coverResult,audioResult] = await Promise.all([
          row.cover_path ? supabase.storage.from('sonora-releases').createSignedUrl(row.cover_path,3600) : Promise.resolve({data:null}),
          row.audio_path ? supabase.storage.from('sonora-releases').createSignedUrl(row.audio_path,3600) : Promise.resolve({data:null})
        ]);
        const trackUrls = await Promise.all((row.tracklist || []).map(async track => {
          if (!track.audio_path) return { ...track, audio_url:'' };
          const result = await supabase.storage.from('sonora-releases').createSignedUrl(track.audio_path,3600);
          return { ...track, audio_url:result.data?.signedUrl || '' };
        }));
        return [row.id,{cover:coverResult.data?.signedUrl || '',audio:audioResult.data?.signedUrl || '',tracks:trackUrls}];
      }));
      setCovers(Object.fromEntries(entries));
      setAudioUrls(Object.fromEntries(entries.map(([id,value])=>[id,value.audio])));
    } catch (err) {
      setError('Не удалось загрузить релизы: ' + (err.message || 'неизвестная ошибка'));
    } finally { setLoading(false); }
  },[user.id]);

  useEffect(()=>{load();},[load]);
  useEffect(() => {
    const channel = supabase.channel('artist-release-updates-' + user.id)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'release_submissions',filter:'user_id=eq.'+user.id},payload=>{
        const next=payload.new||{};
        setRows(old=>old.map(row=>row.id===next.id?{...row,...next}:row));
        const title=next.track_title||'Твой релиз';
        const statusText=labels[next.status]||next.status;
        setNotice(statusText?title+': статус изменён — '+statusText+'.':title+': карточка обновлена.');
      }).subscribe();
    return ()=>{supabase.removeChannel(channel);};
  },[user.id]);

  const update=(key,value)=>setForm(old=>({...old,[key]:value}));
  const updateTrack=(index,key,value)=>setTracks(old=>old.map((track,i)=>i===index?{...track,[key]:value}:track));
  const changeType=value=>{
    update('release_type',value);
    setTracks(value==='single'?[emptyTrack()]:old=>old.length>=2?old:[...old,emptyTrack()]);
  };
  const submit=async e=>{
    e.preventDefault(); setError(''); setNotice('');
    if(sending)return;
    if(!cover){setError('Добавь обложку релиза.');return;}
    if(!cover.type.startsWith('image/')){setError('Обложка должна быть изображением JPG, PNG или WebP.');return;}
    if(cover.size>15*1024*1024){setError('Размер обложки не должен превышать 15 МБ.');return;}
    if(form.release_type==='single'&&tracks.length!==1){setError('Для сингла нужен ровно один трек.');return;}
    if(form.release_type!=='single'&&tracks.length<2){setError('Для EP или альбома добавь минимум два трека.');return;}
    if(tracks.some(t=>!t.title.trim()||!t.audio)){setError('Укажи название и аудиофайл для каждого трека.');return;}
    if(tracks.some(t=>!isSupportedAudio(t.audio))){setError('Поддерживаются WAV, FLAC, MP3 и M4A.');return;}
    if(tracks.some(t=>t.audio.size>90*1024*1024)){setError('Каждый аудиофайл должен быть не больше 90 МБ.');return;}
    if(aiUsed&&aiComponents.length===0){setError('Укажи, в каких частях релиза использовался ИИ.');return;}

    setSending(true);
    const uploaded=[];
    try{
      const base=user.id+'/'+crypto.randomUUID();
      const coverPath=base+'-cover.'+ext(cover,'jpg');
      const coverUpload=await supabase.storage.from('sonora-releases').upload(coverPath,cover,{upsert:false});
      if(coverUpload.error)throw new Error('Не удалось загрузить обложку: '+coverUpload.error.message);
      uploaded.push(coverPath);

      const tracklist=[];
      for(let i=0;i<tracks.length;i++){
        const track=tracks[i];
        const audioPath=base+'-track-'+String(i+1).padStart(2,'0')+'.'+ext(track.audio,'wav');
        const audioUpload=await supabase.storage.from('sonora-releases').upload(audioPath,track.audio,{upsert:false,contentType:audioContentType(track.audio)});
        if(audioUpload.error)throw new Error('Не удалось загрузить трек '+(i+1)+': '+audioUpload.error.message);
        uploaded.push(audioPath);
        tracklist.push({track_number:i+1,title:track.title.trim(),featuring:track.featuring.trim()||null,isrc:track.isrc.trim()||null,audio_path:audioPath});
      }

      const {error:insertError}=await supabase.from('release_submissions').insert({
        user_id:user.id,artist_name:profile.artist_name||'Artist',primary_artist:profile.artist_name||'Artist',
        track_title:form.release_title.trim(),version:form.version.trim()||null,
        featuring:tracklist.map(t=>t.featuring).filter(Boolean).join(', ')||null,
        genre:form.genre.trim(),language:form.language.trim()||null,release_type:form.release_type,
        release_date:form.release_date||null,isrc:tracklist.length===1?tracklist[0].isrc:null,
        notes:form.notes.trim()||null,cover_path:coverPath,
        audio_path:tracklist.length===1?tracklist[0].audio_path:null,
        tracklist,ai_used:aiUsed,ai_components:aiUsed?aiComponents:[]
      });
      if(insertError)throw new Error('Файлы загружены, но карточка релиза не сохранилась: '+insertError.message);
      setForm(initial);setCover(null);setTracks([emptyTrack()]);setAiUsed(false);setAiComponents([]);setShowForm(false);
      setNotice('Релиз отправлен команде SONORA DIGITAL на рассмотрение.');await load();
    }catch(err){
      if(uploaded.length)await supabase.storage.from('sonora-releases').remove(uploaded);
      setError(err.message||'Не удалось отправить релиз.');
    }finally{setSending(false);}
  };

  const aiOptions=[['vocal','Вокал'],['music','Музыка / инструментал'],['lyrics','Текст песни'],['cover','Обложка'],['other','Другое']];
  return <section className="artist-release-workspace">
    <div className="artist-workspace-heading">
      <div><span className="workspace-kicker">03 / RELEASE MANAGEMENT</span><h2>МОИ РЕЛИЗЫ</h2><p>Отправляй синглы, EP и альбомы — следи за статусом.</p></div>
      <button className="button button-dark" onClick={()=>{setShowForm(v=>!v);setError('');}}><Upload size={15}/>{showForm?'Закрыть форму':'Отправить релиз'}<ArrowUpRight size={15}/></button>
    </div>
    {notice&&<p className="artist-success">{notice}</p>}
    {error&&<p className="admin-error" role="alert">{error}</p>}
    {showForm&&<form className="release-submit-form" onSubmit={submit}>
      <div className="release-form-top"><div><span>NEW RELEASE</span><h3>НОВЫЙ РЕЛИЗ</h3></div><span>SONORA DIGITAL</span></div>
      <div className="release-form-grid">
        <label>Название релиза *<input required value={form.release_title} onChange={e=>update('release_title',e.target.value)} placeholder="Название сингла, EP или альбома"/></label>
        <label>Версия / Remix<input value={form.version} onChange={e=>update('version',e.target.value)} placeholder="Radio Edit, Remix..."/></label>
        <label>Жанр *<input required value={form.genre} onChange={e=>update('genre',e.target.value)} placeholder="Pop, Hip-Hop, Electronic..."/></label>
        <label>Язык<input value={form.language} onChange={e=>update('language',e.target.value)} placeholder="Русский, English..."/></label>
        <label>Тип релиза<select value={form.release_type} onChange={e=>changeType(e.target.value)}><option value="single">Сингл · 1 трек</option><option value="ep">EP · от 2 треков</option><option value="album">Альбом · от 2 треков</option></select></label>
        <label>Желаемая дата релиза<input type="date" value={form.release_date} onChange={e=>update('release_date',e.target.value)}/></label>
      </div>
      <div className="release-track-editor">
        <div className="release-list-head"><h3>ТРЕК-ЛИСТ · {tracks.length}</h3>{form.release_type!=='single'&&<button type="button" onClick={()=>setTracks(old=>[...old,emptyTrack()])}><Plus size={14}/> Добавить трек</button>}</div>
        {tracks.map((track,index)=><div className="release-track-row" key={index}>
          <div className="release-track-number">{String(index+1).padStart(2,'0')}</div>
          <div className="release-track-fields">
            <label>Название трека *<input required value={track.title} onChange={e=>updateTrack(index,'title',e.target.value)} placeholder="Название композиции"/></label>
            <label>Featuring<input value={track.featuring} onChange={e=>updateTrack(index,'featuring',e.target.value)} placeholder="Приглашённый артист"/></label>
            <label>ISRC<input value={track.isrc} onChange={e=>updateTrack(index,'isrc',e.target.value)} placeholder="Если уже есть"/></label>
            <label className="release-file-input"><FileAudio size={19}/><b>АУДИОФАЙЛ *</b><span>{track.audio?track.audio.name:'WAV / FLAC / MP3 / M4A · до 90 МБ'}</span><input type="file" accept="audio/*,.wav,.flac,.mp3,.m4a" onChange={e=>updateTrack(index,'audio',e.target.files?.[0]||null)}/></label>
          </div>
          {form.release_type!=='single'&&tracks.length>2&&<button type="button" className="release-track-remove" aria-label="Удалить трек" onClick={()=>setTracks(old=>old.filter((_,i)=>i!==index))}><Trash2 size={16}/></button>}
        </div>)}
      </div>
      <label className="release-notes-label">Комментарий для команды<textarea rows="3" value={form.notes} onChange={e=>update('notes',e.target.value)} placeholder="Дополнительная информация о релизе"/></label>
      <div className="release-file-grid">
        <label className="release-file-input"><ImageIcon size={22}/><b>ОБЛОЖКА РЕЛИЗА *</b><span>{cover?cover.name:'JPG / PNG / WebP · до 15 МБ'}</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setCover(e.target.files?.[0]||null)}/></label>
      </div>
      <div className="release-ai-disclosure">
        <div className="release-ai-heading"><Sparkles size={19}/><div><b>AI DISCLOSURE</b><span>Информация об использовании искусственного интеллекта</span></div></div>
        <p>Использовался ли ИИ при создании этого релиза?</p>
        <div className="release-ai-options"><label><input type="radio" name="ai-used" checked={!aiUsed} onChange={()=>{setAiUsed(false);setAiComponents([]);}}/> Нет, ИИ не использовался</label><label><input type="radio" name="ai-used" checked={aiUsed} onChange={()=>setAiUsed(true)}/> Да, ИИ использовался</label></div>
        {aiUsed&&<div className="release-ai-components"><span>Отметь, где именно применялся ИИ *</span>{aiOptions.map(([value,label])=><label key={value}><input type="checkbox" checked={aiComponents.includes(value)} onChange={e=>setAiComponents(old=>e.target.checked?[...old,value]:old.filter(x=>x!==value))}/>{label}</label>)}</div>}
      </div>
      <p className="release-file-hint">Загруженные файлы доступны только тебе и команде лейбла. Отправка не означает автоматическую публикацию. Указывай ИИ-пометку честно для каждого релиза.</p>
      <button className="button button-dark submit-button" disabled={sending}>{sending?'Загружаем файлы и отправляем...':'Отправить на проверку'} <ArrowUpRight size={16}/></button>
    </form>}
    <div className="release-list-head"><h3>ИСТОРИЯ РЕЛИЗОВ</h3><button onClick={load} disabled={loading}><RefreshCw size={14}/> Обновить</button></div>
    {loading?<div className="release-empty">Загружаем релизы...</div>:rows.length===0?<div className="release-empty"><Disc3 size={28}/><b>ЗДЕСЬ ПОЯВЯТСЯ ТВОИ РЕЛИЗЫ</b><span>Отправь первый релиз через форму выше.</span></div>:
      <div className="release-submission-list">{rows.map(row=><article className="release-submission" key={row.id}>
        {covers[row.id]?.cover?<img src={covers[row.id].cover} alt="Обложка релиза"/>:<div className="release-cover-placeholder"><Music2/></div>}
        <div className="release-submission-info"><b>{row.track_title}</b><span>{row.release_type==='single'?'Сингл':row.release_type==='ep'?'EP':'Альбом'} · {(row.tracklist||[]).length||1} трек(ов) · {row.genre} · {new Date(row.created_at).toLocaleDateString('ru-RU')}</span>{row.ai_used&&<span className="release-ai-badge"><Sparkles size={12}/> AI DISCLOSED</span>}{row.admin_comment&&<p>Комментарий SONORA: {row.admin_comment}</p>}</div>
        <div className="release-submission-side">
          {(covers[row.id]?.tracks||[]).map(track=><div className="release-history-track" key={track.track_number}><span>{String(track.track_number).padStart(2,'0')} · {track.title}</span>{track.audio_url&&<audio className="artist-demo-player" controls preload="none" src={track.audio_url} aria-label={'Демо '+track.title}/>}</div>)}
          {!(covers[row.id]?.tracks||[]).length&&audioUrls[row.id]&&<audio className="artist-demo-player" controls preload="none" src={audioUrls[row.id]} aria-label={'Демо '+row.track_title}/>}
          <span className={'release-status status-'+row.status}>{labels[row.status]||row.status}</span>
          {row.status==='delivered'&&row.upc&&row.upc_verified&&isValidGTIN(row.upc)&&<button type="button" className="release-upc" onClick={()=>navigator.clipboard?.writeText(row.upc)}><CheckCircle2 size={13}/> UPC: {row.upc} <Copy size={12}/></button>}
        </div>
      </article>)}</div>}
  </section>;
}
