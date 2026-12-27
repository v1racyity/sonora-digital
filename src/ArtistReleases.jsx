import { useCallback, useEffect, useState, useMemo } from 'react';
import { supabase } from './supabase.js';
import './release-submit.css';
import { ArrowUpRight, Disc3, Upload, Music2, RefreshCw, FileAudio, Image as ImageIcon, Copy, CheckCircle2 } from 'lucide-react';

const initial = { track_title:'', version:'', featuring:'', genre:'', language:'', release_type:'single', release_date:'', original_release_date:'', release_year:String(new Date().getFullYear()), upc:'', isrc:'', notes:'', moderator_comment:'' };
const labels = {
  draft:'Черновик', submitted:'Отправлен', in_review:'На проверке', needs_changes:'Нужны правки',
  approved:'Одобрен', delivered:'Доставлен', rejected:'Отклонён'
};

function isValidGTIN(value) {
  const digits = String(value || '').replace(/\s|-/g, '');
  if (!/^\d+$/.test(digits) || ![12, 13, 14].includes(digits.length)) return false;
  const body = digits.slice(0, -1).split('').reverse().map(Number);
  const sum = body.reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(digits.slice(-1));
}

function ext(file, fallback) {
  const part = file.name.split('.').pop()?.toLowerCase();
  return part && part.length < 8 ? part : fallback;
}

function isSupportedAudio(file) {
  const extension = ext(file, '');
  const supportedExtensions = ['wav', 'flac', 'mp3', 'm4a'];
  const supportedTypes = [
    'audio/wav', 'audio/x-wav', 'audio/flac', 'audio/mpeg',
    'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a'
  ];
  return supportedExtensions.includes(extension) ||
    supportedTypes.includes((file.type || '').toLowerCase());
}

function audioContentType(file) {
  const extension = ext(file, '');
  const types = {
    wav: 'audio/wav',
    flac: 'audio/flac',
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4'
  };
  return types[extension] || file.type || 'application/octet-stream';
}

export default function ArtistReleases({ user, profile }) {
  const [form,setForm] = useState(initial);
  const [cover,setCover] = useState(null);
  const [audio,setAudio] = useState(null);
  const [tracks,setTracks] = useState([]);
  const [coverAiUsed,setCoverAiUsed] = useState(false);
  const [rows,setRows] = useState([]);
  const [covers,setCovers] = useState({});
  const [audioUrls,setAudioUrls] = useState({});
  const [loading,setLoading] = useState(true);
  const [sending,setSending] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [showForm,setShowForm] = useState(false);
  const [expandedId,setExpandedId] = useState('');
  const coverPreview = useMemo(() => cover ? URL.createObjectURL(cover) : '', [cover]);
  const audioPreview = useMemo(() => audio ? URL.createObjectURL(audio) : '', [audio]);
  useEffect(() => () => { if (coverPreview) URL.revokeObjectURL(coverPreview); }, [coverPreview]);
  useEffect(() => () => { if (audioPreview) URL.revokeObjectURL(audioPreview); }, [audioPreview]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error: loadError } = await supabase.from('release_submissions')
        .select('*').eq('user_id',user.id).order('created_at',{ascending:false});
      if (loadError) throw loadError;
      setRows(data || []);
      const entries = await Promise.all((data || []).map(async r=>{
        const [coverResult,audioResult] = await Promise.all([
          r.cover_path ? supabase.storage.from('sonora-releases').createSignedUrl(r.cover_path,3600) : Promise.resolve({data:null}),
          r.audio_path ? supabase.storage.from('sonora-releases').createSignedUrl(r.audio_path,3600) : Promise.resolve({data:null})
        ]);
        return [r.id,{cover:coverResult.data?.signedUrl || '',audio:audioResult.data?.signedUrl || ''}];
      }));
      setCovers(Object.fromEntries(entries));
      setAudioUrls(Object.fromEntries(entries.map(([id,value])=>[id,value.audio])));
    } catch (err) {
      setError('Не удалось загрузить релизы: ' + (err.message || 'неизвестная ошибка'));
    } finally {
      setLoading(false);
    }
  },[user.id]);

  useEffect(()=>{load();},[load]);

  useEffect(() => {
    const channel = supabase.channel('artist-release-updates-' + user.id)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'release_submissions',
        filter: 'user_id=eq.' + user.id
      }, payload => {
        const next = payload.new || {};
        setRows(old => old.map(row => row.id === next.id ? { ...row, ...next } : row));
        const title = next.track_title || 'Твой релиз';
        const statusText = labels[next.status] || next.status;
        setNotice(statusText ? title + ': статус изменён — ' + statusText + '.' : title + ': карточка обновлена.');
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user.id]);

  const update = (key,value)=>setForm(old=>({...old,[key]:value}));
  const addTrackFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    const next = incoming.map(file => ({id:crypto.randomUUID(),file,filename:file.name,title:file.name.replace(/\.[^/.]+$/,''),artist:profile.artist_name||'',version:'',author:'',composer:'',track_type:'Original',language:form.language||'',lyrics:'',explicit:false,isrc:'',preview_start:'',ai_usage:[]}));
    setTracks(old=>[...old,...next]); setAudio(next[0]?.file||audio);
  };
  const updateTrack = (id,key,value) => setTracks(old=>old.map(track=>track.id===id?{...track,[key]:value}:track));
  const removeTrack = (id) => setTracks(old=>old.filter(track=>track.id!==id));
  const validateCoverDimensions = (file) => new Promise(resolve=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);resolve(img.width===3000&&img.height===3000);};img.onerror=()=>{URL.revokeObjectURL(url);resolve(false);};img.src=url;});

  const submit = async (e) => {
    e.preventDefault(); setError(''); setNotice('');
    if(sending)return;
    if(!cover||tracks.length===0){setError('Добавь обложку и хотя бы один WAV-трек.');return;}
    if(form.release_type==='single'&&tracks.length!==1){setError('Для сингла нужен ровно один трек.');return;}
    if(form.release_type!=='single'&&tracks.length<2){setError('Для EP и альбома добавь минимум два трека.');return;}
    if(cover.size>10*1024*1024){setError('Обложка не должна превышать 10 МБ.');return;}
    if(!await validateCoverDimensions(cover)){setError('Обложка должна быть строго 3000 × 3000 пикселей.');return;}
    for(const track of tracks){if(!/\.wav$/i.test(track.file?.name||'')||track.file.size>50*1024*1024){setError('Каждый аудиофайл должен быть WAV и не превышать 50 МБ.');return;}if(!track.title.trim()||!track.artist.trim()){setError('Укажи название трека и исполнителя для каждой дорожки.');return;}if(!track.lyrics?.trim()){setError('Укажите текст');return;}}
    if(!form.track_title.trim()||!form.genre.trim()||!form.release_date||!form.release_year){setError('Заполни название релиза, жанр, год и дату релиза.');return;}
    setSending(true);const uploaded=[];
    try{
      const base=user.id+'/'+crypto.randomUUID(),coverPath=base+'-cover.'+ext(cover,'jpg');
      const coverUpload=await supabase.storage.from('sonora-releases').upload(coverPath,cover,{upsert:false});
      if(coverUpload.error)throw new Error('Не удалось загрузить обложку: '+coverUpload.error.message);uploaded.push(coverPath);
      const storedTracks=[];
      for(let i=0;i<tracks.length;i++){
        const track=tracks[i],path=base+'-track-'+String(i+1).padStart(2,'0')+'.wav';
        const up=await supabase.storage.from('sonora-releases').upload(path,track.file,{upsert:false,contentType:'audio/wav'});
        if(up.error)throw new Error('Ошибка загрузки трека «'+track.title+'»: '+up.error.message);uploaded.push(path);
        const {file,...metadata}=track;storedTracks.push({...metadata,audio_path:path,track_number:i+1});
      }
      const first=storedTracks[0];
      const payload={user_id:user.id,artist_name:profile.artist_name||'Artist',primary_artist:[...new Set(storedTracks.map(t=>t.artist).filter(Boolean))].join(', '),track_title:form.track_title.trim(),version:form.version.trim()||null,featuring:form.featuring.trim()||null,genre:form.genre.trim(),language:form.language.trim()||first.language||null,release_type:form.release_type,release_date:form.release_date,original_release_date:form.original_release_date||null,release_year:Number(form.release_year),upc:form.upc.trim()||null,isrc:first.isrc||null,notes:form.notes.trim()||null,moderator_comment:form.moderator_comment.trim()||null,cover_path:coverPath,audio_path:first.audio_path,tracklist:storedTracks,cover_ai_used:coverAiUsed,ai_used:coverAiUsed||storedTracks.some(t=>(t.ai_usage||[]).length>0),ai_components:[...(coverAiUsed?['cover']:[]),...new Set(storedTracks.flatMap(t=>t.ai_usage||[]))]};
      const {error:insertError}=await supabase.from('release_submissions').insert(payload);
      if(insertError)throw new Error('Файлы загружены, но карточка релиза не сохранилась: '+insertError.message);
      setForm(initial);setCover(null);setAudio(null);setTracks([]);setCoverAiUsed(false);setShowForm(false);setNotice('Релиз отправлен команде SonoraLab на рассмотрение.');await load();
    }catch(err){if(uploaded.length)await supabase.storage.from('sonora-releases').remove(uploaded);setError(err.message||'Не удалось отправить релиз.');}
    finally{setSending(false);}
  };
  return <section className="artist-release-workspace">
    <div className="artist-workspace-heading">
      <div><span className="workspace-kicker">03 / RELEASE MANAGEMENT</span><h2>МОИ РЕЛИЗЫ</h2><p>Отправляй музыку и следи за её статусом.</p></div>
      <button className="button button-dark" onClick={()=>{setShowForm(v=>!v);setError('');}}><Upload size={15}/>{showForm?'Закрыть форму':'Отправить релиз'}<ArrowUpRight size={15}/></button>
    </div>
    {notice && <p className="artist-success">{notice}</p>}
    {error && <p className="admin-error" role="alert">{error}</p>}
    {showForm && <form className="release-submit-form" onSubmit={submit}>
      <div className="release-form-top"><div><span>NEW RELEASE / SONORALAB</span><h3>НОВЫЙ РЕЛИЗ</h3><p>Полная подготовка релиза к дистрибуции.</p></div><span className="release-form-brand">SONORA<br/>RELEASE HUB</span></div>
      <div className="release-form-section">
        <div className="release-form-section-title"><span>01</span><div><b>ОСНОВНАЯ ИНФОРМАЦИЯ</b><small>Общие сведения о релизе</small></div></div>
        <div className="release-form-grid">
          <label className="release-field-wide">Формат релиза *<select required value={form.release_type} onChange={e=>update('release_type',e.target.value)}><option value="single">Сингл — 1 трек</option><option value="ep">EP — от 2 треков</option><option value="album">Альбом — от 2 треков</option></select></label>
          <label className="release-field-wide">Название релиза *<input required value={form.track_title} onChange={e=>update('track_title',e.target.value)} placeholder="Название релиза"/></label>
          <label>Основной артист<input value={profile.artist_name||''} readOnly/></label>
          <label>Featuring<input value={form.featuring} onChange={e=>update('featuring',e.target.value)} placeholder="Приглашённые артисты"/></label>
          <label>Жанр *<select required value={form.genre} onChange={e=>update('genre',e.target.value)}><option value="">Выберите жанр</option>{['Hip Hop/Rap','Pop','Electronic','R&B','Rock','Alternative','Dance','House','Techno','Trap','Drill','Phonk','Afrobeats','Reggaeton','Latin','Pop Rock','Indie Pop','Indie Rock','Metal','Punk','Jazz','Blues','Soul','Funk','Country','Folk','Classical','Soundtrack','Ambient','Lo-Fi','Children Music','Spoken Word','Другой'].map(x=><option key={x}>{x}</option>)}</select></label>
          <label>Год релиза *<select required value={form.release_year} onChange={e=>update('release_year',e.target.value)}>{Array.from({length:15},(_,i)=>String(new Date().getFullYear()-i)).map(y=><option key={y}>{y}</option>)}</select></label>
          <label>Дата релиза *<input required type="date" value={form.release_date} onChange={e=>update('release_date',e.target.value)}/></label>
          <label>Оригинальная дата релиза<input type="date" value={form.original_release_date} onChange={e=>update('original_release_date',e.target.value)}/></label>
          <label>UPC <span className="release-optional">если уже есть</span><input value={form.upc} onChange={e=>update('upc',e.target.value)} placeholder="UPC / EAN"/></label>
          <label>Язык по умолчанию<select value={form.language} onChange={e=>update('language',e.target.value)}><option value="">Выберите язык</option><option>Русский</option><option>English</option><option>Українська</option><option>Instrumental</option><option>Другой</option></select></label>
        </div>
        <label className="release-notes-label">Комментарий модератору<textarea rows="3" value={form.moderator_comment} onChange={e=>update('moderator_comment',e.target.value)} placeholder="Пожелания, особенности релиза, информация для команды SonoraLab..."/></label>
      </div>
      <div className="release-form-section release-assets-section">
        <div className="release-form-section-title"><span>02</span><div><b>ОБЛОЖКА РЕЛИЗА</b><small>3000 × 3000 px · JPG / PNG / WebP · до 10 МБ</small></div></div>
        <div className="release-file-grid"><label className={'release-file-input '+(cover?'has-file':'')}><ImageIcon size={22}/><b>ЗАГРУЗИТЬ ОБЛОЖКУ *</b><span>{cover?cover.name:'Нажми, чтобы выбрать изображение'}</span>{coverPreview&&<img className="release-upload-cover-preview" src={coverPreview} alt="Предпросмотр обложки"/>}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setCover(e.target.files?.[0]||null)}/></label></div>
        <label className="release-ai-check"><input type="checkbox" checked={coverAiUsed} onChange={e=>setCoverAiUsed(e.target.checked)}/> <span><b>Использование ИИ при создании обложки</b><small>Отметь, если изображение или его элементы созданы с помощью ИИ.</small></span></label>
      </div>
      <div className="release-form-section">
        <div className="release-form-section-title"><span>03</span><div><b>ТРЕК-ЛИСТ</b><small>{form.release_type==='single'?'Для сингла нужен один WAV-файл':'Добавь WAV-файлы всех треков в правильном порядке'}</small></div></div>
        <label className="release-track-add"><FileAudio size={20}/><b>Добавить аудиофайлы</b><small>WAV · до 50 МБ на каждый трек</small><input type="file" accept=".wav,audio/wav,audio/x-wav,audio/wave,audio/vnd.wave" multiple onChange={e=>{addTrackFiles(e.target.files);e.target.value='';}}/></label>
        {tracks.length===0&&<p className="release-file-hint">Пока нет треков. Добавь один WAV для сингла или несколько для EP / альбома.</p>}
        <div className="release-track-editor-list">{tracks.map((track,index)=><article className="release-track-editor" key={track.id}>
          <div className="release-track-editor-head"><b>TRACK {String(index+1).padStart(2,'0')}</b><span>{track.filename}</span><button type="button" onClick={()=>removeTrack(track.id)}>Удалить</button></div>
          <div className="release-form-grid">
            <label>Название трека *<input required value={track.title} onChange={e=>updateTrack(track.id,'title',e.target.value)}/></label>
            <label>Исполнитель *<input required value={track.artist} onChange={e=>updateTrack(track.id,'artist',e.target.value)}/></label>
            <label>Версия / Remix<input value={track.version} onChange={e=>updateTrack(track.id,'version',e.target.value)} placeholder="Original / Radio Edit"/></label>
            <label>Тип записи<select value={track.track_type} onChange={e=>updateTrack(track.id,'track_type',e.target.value)}><option>Original</option><option>Remix</option><option>Live</option><option>Instrumental</option><option>Acoustic</option></select></label>
            <label>Автор текста<input value={track.author} onChange={e=>updateTrack(track.id,'author',e.target.value)} placeholder="Имя автора"/></label>
            <label>Композитор<input value={track.composer} onChange={e=>updateTrack(track.id,'composer',e.target.value)} placeholder="Имя композитора"/></label>
            <label>Язык трека<select value={track.language} onChange={e=>updateTrack(track.id,'language',e.target.value)}><option value="">Не указан</option><option>Русский</option><option>English</option><option>Українська</option><option>Instrumental</option><option>Другой</option></select></label>
            <label>ISRC<input value={track.isrc} onChange={e=>updateTrack(track.id,'isrc',e.target.value)} placeholder="Если уже присвоен"/></label>
            <label>Начало превью (сек.)<input type="number" min="0" value={track.preview_start} onChange={e=>updateTrack(track.id,'preview_start',e.target.value)}/></label>
          </div>
          <label className="release-notes-label">Добавьте текст (обязательно)<textarea rows="4" required value={track.lyrics} onChange={e=>updateTrack(track.id,'lyrics',e.target.value)} placeholder="Вставьте полный текст песни..."/></label>
          <label className="release-ai-check"><input type="checkbox" checked={track.explicit} onChange={e=>updateTrack(track.id,'explicit',e.target.checked)}/> <span><b>Explicit content</b><small>В треке присутствует ненормативная лексика или взрослый контент.</small></span></label>
          <div className="release-ai-usage"><b>Использование ИИ в треке</b>{[['vocal','Вокал'],['music','Музыка / бит'],['lyrics','Текст'],['other','Другое']].map(([key,label])=><label key={key}><input type="checkbox" checked={track.ai_usage.includes(key)} onChange={e=>updateTrack(track.id,'ai_usage',e.target.checked?[...track.ai_usage,key]:track.ai_usage.filter(x=>x!==key))}/>{label}</label>)}</div>
        </article>)}</div>
      </div>
      <div className="release-form-section"><div className="release-form-section-title"><span>04</span><div><b>ДОПОЛНИТЕЛЬНАЯ ИНФОРМАЦИЯ</b><small>Материалы для команды и модерации</small></div></div><label className="release-notes-label">Комментарий к релизу<textarea rows="3" value={form.notes} onChange={e=>update('notes',e.target.value)} placeholder="Дополнительные сведения, ссылки, пожелания..."/></label></div>
      <div className="release-form-submit"><div className="release-form-section-title"><span>05</span><div><b>ОТПРАВКА НА МОДЕРАЦИЮ</b><small>Проверь данные и отправь релиз команде SonoraLab</small></div></div><button className="button button-dark submit-button" disabled={sending}>{sending?'Загружаем файлы и отправляем...':'Отправить релиз на модерацию'} <ArrowUpRight size={16}/></button></div>
    </form>}
    <div className="release-list-head"><h3>ИСТОРИЯ РЕЛИЗОВ</h3><button onClick={load} disabled={loading}><RefreshCw size={14}/> Обновить</button></div>
    {loading ? <div className="release-empty">Загружаем релизы...</div> : rows.length===0 ? <div className="release-empty"><Disc3 size={28}/><b>ЗДЕСЬ ПОЯВЯТСЯ ТВОИ РЕЛИЗЫ</b><span>Отправь первый релиз через форму выше.</span></div> :
      <div className="release-submission-list">{rows.map(row=><article className="release-submission" key={row.id}>
        {covers[row.id]?.cover ? <img src={covers[row.id].cover} alt="Обложка релиза"/> : <div className="release-cover-placeholder"><Music2/></div>}
        <div className="release-submission-info"><b>{row.track_title}</b><span>{row.release_type==='single'?'Сингл':row.release_type==='ep'?'EP':'Альбом'} · {row.genre} · {new Date(row.created_at).toLocaleDateString('ru-RU')}</span>{row.release_date && <p className="release-card-date">{row.release_date > new Date().toISOString().slice(0,10) ? 'ЗАПЛАНИРОВАНО' : 'ДАТА РЕЛИЗА'} · {new Date(row.release_date+'T00:00:00').toLocaleDateString('ru-RU')}</p>}<button type="button" className="release-details-toggle" onClick={()=>setExpandedId(old=>old===row.id?'':row.id)}>{expandedId===row.id?'Скрыть подробности':'Подробнее о релизе'} <ArrowUpRight size={13}/></button>{expandedId===row.id && <div className="release-expanded-details"><div><span>АРТИСТ</span><b>{row.primary_artist || row.artist_name || profile.artist_name}</b></div><div><span>ЖАНР</span><b>{row.genre || '—'}</b></div><div><span>FEATURING</span><b>{row.featuring || '—'}</b></div><div><span>ВЕРСИЯ</span><b>{row.version || 'Original'}</b></div><div><span>ЯЗЫК</span><b>{row.language || '—'}</b></div><div><span>ISRC</span><b>{row.isrc || 'Не указан'}</b></div><div><span>ОТПРАВЛЕНО</span><b>{new Date(row.created_at).toLocaleString('ru-RU')}</b></div>{row.upc && <div><span>UPC</span><b>{row.upc}</b></div>}{row.admin_comment && <p><strong>Комментарий команды SonoraLab</strong>{row.admin_comment}</p>}{row.notes && <p><strong>Твой комментарий</strong>{row.notes}</p>}</div>}</div>
        <div className="release-submission-side">
          {audioUrls[row.id] && <audio className="artist-demo-player" controls preload="none" src={audioUrls[row.id]} aria-label={'Демо '+row.track_title}/>}
          <span className={'release-status status-'+row.status}>{labels[row.status] || row.status}</span>
          {row.status === 'delivered' && row.upc && row.upc_verified && isValidGTIN(row.upc) &&
            <button type="button" className="release-upc" onClick={() => navigator.clipboard?.writeText(row.upc)}>
              <CheckCircle2 size={13}/> UPC: {row.upc} <Copy size={12}/>
            </button>}
        </div>
      </article>)}</div>}
  </section>;
}
