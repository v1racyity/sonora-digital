import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { Check, Clock3, X, RefreshCw, Music2, Barcode, Download } from 'lucide-react';

function encodePcmWav(audioBuffer) {
  const channels = 2, sampleRate = audioBuffer.sampleRate, frames = audioBuffer.length, bytesPerSample = 2;
  const dataSize = frames * channels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize), view = new DataView(buffer);
  const writeText = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
  writeText(0, 'RIFF'); view.setUint32(4, 36 + dataSize, true); writeText(8, 'WAVE');
  writeText(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, channels, true); view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true); view.setUint16(34, 16, true);
  writeText(36, 'data'); view.setUint32(40, dataSize, true);
  const left = audioBuffer.getChannelData(0), right = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : left;
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    const l = Math.max(-1, Math.min(1, left[i])), r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true); offset += 2;
    view.setInt16(offset, r < 0 ? r * 0x8000 : r * 0x7fff, true); offset += 2;
  }
  return buffer;
}

function isValidGTIN(value) {
  const digits = String(value || '').replace(/\s|-/g, '');
  if (!/^\d+$/.test(digits) || ![12, 13, 14].includes(digits.length)) return false;
  const body = digits.slice(0, -1).split('').reverse().map(Number);
  const sum = body.reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(digits.slice(-1));
}

const statusLabel = { submitted:'На рассмотрении', in_review:'На проверке', needs_changes:'Нужны правки', approved:'Одобрен', delivered:'Доставлен', rejected:'Отклонён' };

export default function AdminReleases() {
  const [rows, setRows] = useState([]);
  const [assets, setAssets] = useState({});
  const [comments, setComments] = useState({});
  const [upcs, setUpcs] = useState({});
  const [releaseDates, setReleaseDates] = useState({});
  const [expanded, setExpanded] = useState(null);
  const [catalogTab, setCatalogTab] = useState('all');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [preparedWav, setPreparedWav] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    const { data, error: queryError } = await supabase.from('release_submissions').select('*').order('created_at', { ascending:false });
    if (queryError) { setError('Не удалось загрузить релизы: ' + queryError.message); setLoading(false); return; }
    setRows(data || []);
    const signed = await Promise.all((data || []).map(async row => {
      const [cover, audio] = await Promise.all([
        row.cover_path ? supabase.storage.from('sonora-releases').createSignedUrl(row.cover_path, 3600) : Promise.resolve({data:null}),
        row.audio_path ? supabase.storage.from('sonora-releases').createSignedUrl(row.audio_path, 3600) : Promise.resolve({data:null})
      ]);
      return [row.id, { cover:cover.data?.signedUrl || '', audio:audio.data?.signedUrl || '' }];
    }));
    setAssets(Object.fromEntries(signed)); setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!preparedWav?.url) return;
    return () => URL.revokeObjectURL(preparedWav.url);
  }, [preparedWav]);
  const downloadTrack = async (row, track, index = 0) => {
    const path = track?.audio_path || (index === 0 ? row.audio_path : '');
    if (!path) { setError('У этого трека не найден аудиофайл.'); return; }
    const baseName = (track?.filename || track?.title || (row.track_title + (index ? ' — трек ' + (index + 1) : '')) || 'SONORA-track')
      .replace(/\\.[^.]+$/, '').replace(/[\\\\/:*?"<>|]+/g, '-').trim() || 'SONORA-track';
    const key = row.id + ':' + index;
    setDownloading(key); setError(''); setPreparedWav(null);
    let audioContext;
    try {
      // Download through the Supabase SDK instead of fetching a signed URL.
      // This avoids browser/CORS failures that can surface as the vague "Load failed".
      const { data: sourceBlob, error: downloadError } = await supabase.storage.from('sonora-releases').download(path);
      if (downloadError || !sourceBlob) throw new Error(downloadError?.message || 'Supabase не вернул аудиофайл.');
      if (!sourceBlob.size) throw new Error('Исходный аудиофайл пустой.');
      const sourceBytes = await sourceBlob.arrayBuffer();
      if (sourceBytes.byteLength < 16) throw new Error('Файл слишком маленький или повреждён.');
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error('Браузер не поддерживает обработку аудио.');
      audioContext = new AudioContextClass();
      if (audioContext.state === 'suspended') await audioContext.resume();
      let decoded;
      try {
        decoded = await audioContext.decodeAudioData(sourceBytes.slice(0));
      } catch (decodeError) {
        const ext = String(path).split('.').pop()?.toLowerCase();
        const formatHint = ext === 'flac'
          ? ' Этот браузер может не поддерживать FLAC — загрузите исходник в WAV, MP3 или M4A.'
          : ' Проверьте, что исходник не повреждён и закодирован в поддерживаемом браузером формате.';
        throw new Error('Браузер не смог декодировать исходное аудио.' + formatHint + ' Детали: ' + (decodeError?.message || 'ошибка декодирования'));
      }
      if (!decoded || !decoded.length || !Number.isFinite(decoded.duration)) throw new Error('Аудиофайл не содержит корректной звуковой дорожки.');
      const targetRate = 44100, frameCount = Math.ceil(decoded.duration * targetRate);
      const OfflineContextClass = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OfflineContextClass) throw new Error('Браузер не поддерживает конвертацию WAV.');
      const offline = new OfflineContextClass(2, frameCount, targetRate);
      const source = offline.createBufferSource();
      source.buffer = decoded; source.connect(offline.destination); source.start(0);
      const rendered = await offline.startRendering();
      const wavBlob = new Blob([encodePcmWav(rendered)], { type: 'audio/wav' });
      const blobUrl = URL.createObjectURL(wavBlob);
      // iOS Safari may block a synthetic download after asynchronous audio rendering.
      // Keep the Blob URL alive and expose a real user-tapped download link instead.
      setPreparedWav({ url: blobUrl, filename: baseName + '.wav', size: wavBlob.size });
    } catch (conversionError) {
      setError('Не удалось преобразовать аудио в WAV PCM 16-bit / 44,1 kHz: ' + (conversionError?.message || 'неизвестная ошибка'));
    } finally {
      if (audioContext && audioContext.state !== 'closed') await audioContext.close();
      setDownloading('');
    }
  };

  const changeStatus = async (row, status) => {
    setBusy(true); setError('');
    const { error: updateError } = await supabase.from('release_submissions').update({ status, admin_comment:comments[row.id]?.trim() || null, updated_at:new Date().toISOString() }).eq('id', row.id);
    if (updateError) setError('Не удалось изменить статус: ' + updateError.message);
    else await load();
    setBusy(false);
  };
  const saveReleaseDate = async (row) => {
    const date = releaseDates[row.id] ?? row.release_date ?? '';
    setBusy(true); setError('');
    const { error: updateError } = await supabase.from('release_submissions')
      .update({ release_date: date || null, updated_at: new Date().toISOString() }).eq('id', row.id);
    if (updateError) setError('Не удалось сохранить дату выхода: ' + updateError.message);
    else await load();
    setBusy(false);
  };

  const markDelivered = async (row) => {
    const code = String(upcs[row.id] ?? row.upc ?? '').replace(/\s|-/g, '');
    if (!isValidGTIN(code)) {
      setError('UPC/GTIN должен содержать 12, 13 или 14 цифр с правильной контрольной цифрой.');
      return;
    }
    setBusy(true); setError('');
    const { error: updateError } = await supabase.from('release_submissions').update({
      status: 'delivered',
      upc: code,
      upc_verified: true,
      admin_comment: comments[row.id]?.trim() || row.admin_comment || null,
      updated_at: new Date().toISOString()
    }).eq('id', row.id);
    if (updateError) setError('Не удалось сохранить UPC и статус: ' + updateError.message);
    else await load();
    setBusy(false);
  };

  const pending = rows.filter(r => ['submitted','in_review'].includes(r.status)).length;
  const today = new Date().toISOString().slice(0,10);
  const upcoming = rows.filter(r => r.release_date && r.release_date > today && r.status !== 'rejected');
  const visibleRows = rows.filter(row => {
    const matchesTab = catalogTab === 'all' || (row.release_date && row.release_date > today && row.status !== 'rejected');
    const q = catalogSearch.trim().toLowerCase();
    const matchesSearch = !q || [row.track_title,row.artist_name,row.genre,row.upc,row.isrc].some(value => String(value || '').toLowerCase().includes(q));
    return matchesTab && matchesSearch;
  });
  return <section className="admin-releases">
    <div className="admin-list-head"><h2>КАТАЛОГ РЕЛИЗОВ · {rows.length}</h2><button onClick={load} disabled={loading}><RefreshCw size={15}/> Обновить</button></div>
    <div className="admin-section-tabs" style={{marginBottom:16}}>
      <button className={catalogTab === 'all' ? 'active' : ''} onClick={() => setCatalogTab('all')}>Все релизы ({rows.length})</button>
      <button className={catalogTab === 'upcoming' ? 'active' : ''} onClick={() => setCatalogTab('upcoming')}>Предстоящие релизы ({upcoming.length})</button>
    </div>
    <input aria-label="Поиск по каталогу" value={catalogSearch} onChange={e => setCatalogSearch(e.target.value)} placeholder="Поиск по названию, артисту, UPC, ISRC или жанру" style={{width:'100%',maxWidth:560,marginBottom:18,padding:'13px 15px',border:'1px solid var(--line, #333)',borderRadius:8,background:'var(--surface, #111)',color:'inherit',font:'inherit'}}/>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {loading ? <p className="admin-empty">Загружаем релизы...</p> : visibleRows.length === 0 ? <p className="admin-empty">{catalogTab === 'upcoming' ? 'Предстоящих релизов пока нет. Укажи будущую дату выхода в заявке артиста.' : 'Релизов по этому запросу не найдено.'}</p> :
      <div className="admin-applications">{visibleRows.map(row => <article className="admin-application" key={row.id}>
        <button className="admin-application-main release-admin-main" onClick={() => setExpanded(expanded === row.id ? null : row.id)}>
          <span className="admin-artist">{row.track_title}</span><span className="admin-email">{row.artist_name} · {row.genre}</span>
          <span className={'admin-status release-admin-status ' + row.status}>{statusLabel[row.status] || row.status}</span>
          {row.release_date && row.release_date > today && row.status !== 'rejected' && <span className="admin-email">ВЫХОД ЧЕРЕЗ {Math.max(0,Math.ceil((new Date(row.release_date+'T00:00:00')-new Date(today+'T00:00:00'))/86400000))} ДН.</span>}
        </button>
        {expanded === row.id && <div className="admin-detail release-admin-detail">
          {assets[row.id]?.cover ? <img className="admin-release-cover" src={assets[row.id].cover} alt={'Обложка ' + row.track_title}/> : <div className="release-cover-placeholder"><Music2/></div>}
          <div className="release-admin-grid">
            <div><small>АРТИСТ</small><p>{row.artist_name}</p></div><div><small>НАЗВАНИЕ ТРЕКА</small><p>{row.track_title}</p></div>
            <div><small>ТИП</small><p>{row.release_type === 'single' ? 'Сингл' : row.release_type === 'ep' ? 'EP' : 'Альбом'}</p></div>
            <div><small>ВЕРСИЯ</small><p>{row.version || '—'}</p></div><div><small>FEATURING</small><p>{row.featuring || '—'}</p></div>
            <div><small>ЖАНР / ЯЗЫК</small><p>{row.genre} · {row.language || '—'}</p></div><div><small>ДАТА РЕЛИЗА</small><p>{row.release_date || 'Не указана'}</p></div>
            <div><small>ISRC</small><p>{row.isrc || '—'}</p></div><div><small>UPC / GTIN</small><p>{row.upc || 'Ещё не присвоен'}{row.upc_verified ? ' · формат проверен' : ''}</p></div><div><small>ОТПРАВЛЕН</small><p>{new Date(row.created_at).toLocaleString('ru-RU')}</p></div>
            <div className="release-admin-notes"><small>КОММЕНТАРИЙ АРТИСТА</small><p>{row.notes || 'Нет комментария'}</p></div>
          </div>
          <div className="release-admin-audio">
            {assets[row.id]?.audio ? <audio controls preload="none" src={assets[row.id].audio}/> : <span>Аудиофайл недоступен</span>}
            {row.audio_path && <button type="button" className="admin-approve" disabled={downloading === row.id + ':0'} onClick={() => downloadTrack(row, { audio_path: row.audio_path, title: row.track_title }, 0)}><Download size={15}/>{downloading === row.id + ':0' ? 'Готовим файл…' : 'Подготовить WAV PCM'}</button>}
            {preparedWav && <div className="release-wav-ready" role="status"><span>WAV готов · {(preparedWav.size / 1048576).toFixed(1)} МБ</span><a className="admin-approve" href={preparedWav.url} download={preparedWav.filename} style={{display:'inline-flex',alignItems:'center',gap:8,textDecoration:'none'}}><Download size={15}/> Скачать готовый WAV</a></div>}
          </div>
          {Array.isArray(row.tracklist) && row.tracklist.length > 1 && <div className="release-admin-track-downloads">
            <small>СКАЧАТЬ ТРЕКИ В WAV PCM</small>
            {row.tracklist.map((track, index) => <button type="button" key={track.audio_path || index} className="admin-review" disabled={!track.audio_path || downloading === row.id + ':' + (index + 1)} onClick={() => downloadTrack(row, track, index + 1)}>
              <Download size={14}/>{track.title || 'Трек ' + (index + 1)}{downloading === row.id + ':' + (index + 1) ? ' · готовим…' : ''}
            </button>)}
          </div>}
          <label className="release-admin-comment">ДАТА ВЫХОДА / ПРЕДСТОЯЩИЙ РЕЛИЗ<input type="date" value={releaseDates[row.id] ?? row.release_date ?? ''} onChange={e => setReleaseDates(old => ({...old, [row.id]:e.target.value}))}/></label>
          <button className="admin-approve" disabled={busy} onClick={() => saveReleaseDate(row)}>Сохранить дату релиза</button>
          <label className="release-admin-comment">UPC / GTIN ПОСЛЕ ВЫХОДА РЕЛИЗА<input className="release-upc-input" inputMode="numeric" value={upcs[row.id] ?? row.upc ?? ''} onChange={e => setUpcs(old => ({...old, [row.id]:e.target.value}))} placeholder="12, 13 или 14 цифр"/><span>Проверяется длина и контрольная цифра. Это не проверка в базе GS1.</span></label>
          <label className="release-admin-comment">КОММЕНТАРИЙ АДМИНИСТРАЦИИ<textarea rows="3" value={comments[row.id] ?? row.admin_comment ?? ''} onChange={e => setComments(old => ({...old, [row.id]:e.target.value}))} placeholder="Например: исправить обложку или метаданные"/></label>
          <div className="admin-actions release-admin-actions">
            <button className="admin-approve" disabled={busy} onClick={() => changeStatus(row,'approved')}><Check size={15}/> Одобрить</button>
            <button className="admin-review" disabled={busy} onClick={() => changeStatus(row,'in_review')}><Clock3 size={15}/> На проверке</button>
            <button className="admin-fix" disabled={busy} onClick={() => changeStatus(row,'needs_changes')}>Нужны правки</button>
            <button className="admin-reject" disabled={busy} onClick={() => changeStatus(row,'rejected')}><X size={15}/> Отклонить</button>
            <button className="admin-approve" disabled={busy} onClick={() => markDelivered(row)}><Barcode size={15}/> Доставлен + проверить UPC</button>
          </div>
        </div>}
      </article>)}</div>}
  </section>;
}