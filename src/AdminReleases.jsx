import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { Check, Clock3, X, RefreshCw, Music2, Barcode, Download } from 'lucide-react';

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
  const downloadTrack = async (row, track, index = 0) => {
    const path = track?.audio_path || (index === 0 ? row.audio_path : '');
    if (!path) { setError('У этого трека не найден аудиофайл.'); return; }
    const filename = (track?.filename || track?.title || (row.track_title + (index ? ' — трек ' + (index + 1) : '')) || 'SONORA-track')
      .replace(/[\\/:*?"<>|]+/g, '-').trim() + '.wav';
    const key = row.id + ':' + index;
    setDownloading(key); setError('');
    const { data, error: signedError } = await supabase.storage
      .from('sonora-releases')
      .createSignedUrl(path, 120, { download: filename });
    if (signedError || !data?.signedUrl) {
      setError('Не удалось подготовить скачивание: ' + (signedError?.message || 'файл недоступен'));
      setDownloading('');
      return;
    }
    const link = document.createElement('a');
    link.href = data.signedUrl;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setDownloading('');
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
            {row.audio_path && <button type="button" className="admin-approve" disabled={downloading === row.id + ':0'} onClick={() => downloadTrack(row, { audio_path: row.audio_path, title: row.track_title }, 0)}><Download size={15}/>{downloading === row.id + ':0' ? 'Готовим файл…' : 'Скачать WAV'}</button>}
          </div>
          {Array.isArray(row.tracklist) && row.tracklist.length > 1 && <div className="release-admin-track-downloads">
            <small>СКАЧАТЬ ТРЕКИ РЕЛИЗА</small>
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