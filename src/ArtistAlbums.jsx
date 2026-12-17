import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import { Album, ArrowUpRight, Image as ImageIcon, FileAudio, Plus, Trash2, Disc3 } from 'lucide-react';

const blankTrack = () => ({ id: crypto.randomUUID(), title: '', audio: null });
const ext = (file, fallback) => {
  const part = file?.name?.split('.').pop()?.toLowerCase();
  return part && part.length < 8 ? part : fallback;
};
const audioType = file => ({ wav:'audio/wav', flac:'audio/flac', mp3:'audio/mpeg', m4a:'audio/mp4' }[ext(file, '')] || file.type || 'application/octet-stream');
const validAudio = file => ['wav','flac','mp3','m4a'].includes(ext(file, ''));

export default function ArtistAlbums({ user, profile }) {
  const [albumTitle, setAlbumTitle] = useState('');
  const [genre, setGenre] = useState(profile?.genre || '');
  const [language, setLanguage] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [notes, setNotes] = useState('');
  const [cover, setCover] = useState(null);
  const [tracks, setTracks] = useState(Array.from({ length: 7 }, blankTrack));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const preview = useMemo(() => cover ? URL.createObjectURL(cover) : '', [cover]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const { data, error: loadError } = await supabase.from('release_submissions')
        .select('id,track_title,genre,status,created_at,release_date,notes')
        .eq('user_id', user.id).eq('release_type', 'album')
        .order('created_at', { ascending: false });
      if (active) {
        if (loadError) setError('Не удалось загрузить отправленные альбомные треки: ' + loadError.message);
        setRows(data || []);
        setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [user.id]);

  const updateTrack = (id, patch) => setTracks(old => old.map(track => track.id === id ? { ...track, ...patch } : track));
  const addTrack = () => setTracks(old => [...old, blankTrack()]);
  const removeTrack = id => setTracks(old => old.length > 7 ? old.filter(track => track.id !== id) : old);

  const submit = async event => {
    event.preventDefault();
    setError(''); setNotice('');
    if (sending) return;
    const cleanTracks = tracks.map(track => ({ ...track, title: track.title.trim() }));
    if (cleanTracks.length < 7) return setError('Для альбома необходимо минимум 7 треков.');
    if (!albumTitle.trim() || !genre.trim()) return setError('Укажи название альбома и жанр.');
    if (!cover) return setError('Добавь общую обложку альбома.');
    if (!cover.type.startsWith('image/') || cover.size > 15 * 1024 * 1024) return setError('Обложка должна быть изображением до 15 МБ.');
    if (cleanTracks.some(track => !track.title || !track.audio)) return setError('Заполни название и добавь аудиофайл для каждого трека.');
    if (cleanTracks.some(track => !validAudio(track.audio))) return setError('Поддерживаются WAV, FLAC, MP3 и M4A.');
    if (cleanTracks.some(track => track.audio.size > 90 * 1024 * 1024)) return setError('Размер каждого аудиофайла не должен превышать 90 МБ.');

    setSending(true);
    const uploaded = [];
    try {
      const base = user.id + '/album-' + crypto.randomUUID();
      const coverPath = base + '-cover.' + ext(cover, 'jpg');
      const coverUpload = await supabase.storage.from('sonora-releases').upload(coverPath, cover, { upsert: false });
      if (coverUpload.error) throw new Error('Не удалось загрузить обложку: ' + coverUpload.error.message);
      uploaded.push(coverPath);

      const records = [];
      for (let index = 0; index < cleanTracks.length; index++) {
        const track = cleanTracks[index];
        const audioPath = base + '-track-' + String(index + 1).padStart(2, '0') + '.' + ext(track.audio, 'wav');
        const audioUpload = await supabase.storage.from('sonora-releases').upload(audioPath, track.audio, {
          upsert: false, contentType: audioType(track.audio)
        });
        if (audioUpload.error) throw new Error('Трек ' + (index + 1) + ': ' + audioUpload.error.message);
        uploaded.push(audioPath);
        records.push({
          user_id: user.id,
          artist_name: profile?.artist_name || 'Artist',
          primary_artist: profile?.artist_name || 'Artist',
          track_title: track.title,
          genre: genre.trim(),
          language: language.trim() || null,
          release_type: 'album',
          release_date: releaseDate || null,
          notes: 'Альбом: ' + albumTitle.trim() + ' · Трек ' + (index + 1) + '/' + cleanTracks.length + (notes.trim() ? ' · ' + notes.trim() : ''),
          cover_path: coverPath,
          audio_path: audioPath
        });
      }
      const { error: insertError } = await supabase.from('release_submissions').insert(records);
      if (insertError) throw new Error('Файлы загружены, но заявки не сохранились: ' + insertError.message);
      setAlbumTitle(''); setGenre(profile?.genre || ''); setLanguage(''); setReleaseDate('');
      setNotes(''); setCover(null); setTracks(Array.from({ length: 7 }, blankTrack));
      setNotice('Альбом «' + albumTitle.trim() + '» отправлен на рассмотрение: ' + cleanTracks.length + ' треков.');
      const { data } = await supabase.from('release_submissions').select('id,track_title,genre,status,created_at,release_date,notes')
        .eq('user_id', user.id).eq('release_type', 'album').order('created_at', { ascending: false });
      setRows(data || []);
    } catch (err) {
      if (uploaded.length) await supabase.storage.from('sonora-releases').remove(uploaded);
      setError(err.message || 'Не удалось отправить альбом.');
    } finally {
      setSending(false);
    }
  };

  return <section className="artist-albums-page">
    <div className="artist-workspace-heading">
      <div><span className="workspace-kicker">04 / ALBUM SUBMISSION</span><h2>АЛЬБОМЫ</h2><p>Отдельная подача полноформатных релизов от 7 треков.</p></div>
      <span className="artist-album-minimum"><Disc3 size={15}/> ОТ 7 ТРЕКОВ</span>
    </div>
    {notice && <p className="artist-success">{notice}</p>}
    {error && <p className="admin-error" role="alert">{error}</p>}
    <form className="artist-album-form" onSubmit={submit}>
      <div className="artist-album-form-head"><div><span>SONORALAB / ALBUM RELEASE</span><h3>НОВЫЙ АЛЬБОМ</h3></div><Album size={25}/></div>
      <div className="release-form-grid">
        <label>Название альбома *<input required value={albumTitle} onChange={e => setAlbumTitle(e.target.value)} placeholder="Название альбома"/></label>
        <label>Жанр *<input required value={genre} onChange={e => setGenre(e.target.value)} placeholder="Pop, Hip-Hop, Electronic..."/></label>
        <label>Язык релиза<input value={language} onChange={e => setLanguage(e.target.value)} placeholder="Русский, English..."/></label>
        <label>Желаемая дата релиза<input type="date" value={releaseDate} onChange={e => setReleaseDate(e.target.value)}/></label>
      </div>
      <label className="artist-album-cover"><ImageIcon size={22}/><b>ОБЩАЯ ОБЛОЖКА АЛЬБОМА *</b><span>{cover ? cover.name : 'JPG / PNG / WebP · до 15 МБ'}</span>{preview && <img src={preview} alt="Предпросмотр обложки альбома"/>}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setCover(e.target.files?.[0] || null)}/></label>
      <div className="artist-album-track-head"><div><h4>ТРЕКЛИСТ</h4><p>Добавь минимум 7 композиций и аудиофайл для каждой.</p></div><b>{tracks.length} треков</b></div>
      <div className="artist-album-tracks">{tracks.map((track, index) => <div className="artist-album-track" key={track.id}>
        <span className="artist-album-track-number">{String(index + 1).padStart(2, '0')}</span>
        <label>Название трека *<input required value={track.title} onChange={e => updateTrack(track.id, { title: e.target.value })} placeholder={'Трек ' + (index + 1)}/></label>
        <label className="artist-album-audio"><FileAudio size={17}/><span>{track.audio ? track.audio.name : 'Загрузить аудио *'}</span><input type="file" accept="audio/*,.wav,.flac,.mp3,.m4a" onChange={e => updateTrack(track.id, { audio: e.target.files?.[0] || null })}/></label>
        {tracks.length > 7 && <button type="button" className="artist-album-remove" onClick={() => removeTrack(track.id)} aria-label={'Удалить трек ' + (index + 1)}><Trash2 size={16}/></button>}
      </div>)}</div>
      <button type="button" className="artist-album-add" onClick={addTrack}><Plus size={16}/> Добавить трек</button>
      <label className="release-notes-label">Комментарий для команды<textarea rows="3" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Концепция альбома, особенности релиза и другая информация"/></label>
      <p className="release-file-hint">Все аудиофайлы и общая обложка отправляются команде SonoraLab вместе с заявкой. Минимум — 7 треков.</p>
      <button className="button button-dark submit-button" disabled={sending || tracks.length < 7}>{sending ? 'Загружаем альбом...' : 'Отправить альбом на проверку'} <ArrowUpRight size={16}/></button>
    </form>
    <div className="release-list-head"><h3>ОТПРАВЛЕННЫЕ АЛЬБОМНЫЕ ТРЕКИ</h3></div>
    {loading ? <div className="release-empty">Загружаем...</div> : rows.length === 0 ? <div className="release-empty"><Album size={28}/><b>АЛЬБОМОВ ПОКА НЕТ</b><span>Отправленные альбомы появятся здесь после подачи.</span></div> : <div className="artist-album-history">{rows.map(row => <article key={row.id}><div><b>{row.track_title}</b><span>{row.notes?.split(' · Трек ')[0] || 'Альбом'} · {row.genre}</span></div><span className={'release-status status-' + row.status}>{({ submitted:'Отправлен', in_review:'На проверке', needs_changes:'Нужны правки', approved:'Одобрен', delivered:'Доставлен', rejected:'Отклонён' })[row.status] || row.status}</span></article>)}</div>}
  </section>;
}
