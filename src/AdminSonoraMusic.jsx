import { useState } from 'react';
import { supabase } from './supabase.js';
import { Disc3, RefreshCw, UploadCloud, CheckCircle2, AlertTriangle } from 'lucide-react';

const RELEASES = [
  { title: 'Киса', artist: 'Сплетница', date: '16.12.2026' },
  { title: 'БЕЙБИ НА ПАТИ', artist: 'Dollykiss', date: '06.12.2026' },
  { title: 'Водопад', artist: 'Сплетница', date: '18.12.2026' }
];

export default function AdminSonoraMusic() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const publish = async () => {
    if (busy) return;
    const confirmed = window.confirm('Опубликовать три подготовленных релиза в публичном каталоге SONORA MUSIC?');
    if (!confirmed) return;
    setBusy(true); setError(''); setResult(null);
    const { data, error: invokeError } = await supabase.functions.invoke('publish-sonora-music-releases', { method: 'POST' });
    if (invokeError || data?.error) {
      let message = data?.error || invokeError?.message;
      if (!data?.error && invokeError?.context) {
        try { const body = await invokeError.context.clone().json(); message = body?.error || body?.message || message; } catch {}
      }
      setError(message || 'Не удалось запустить публикацию.');
    } else {
      setResult(data);
      if ((data.results || []).some(item => !item.ok)) setError('Часть релизов не удалось опубликовать. Проверь подробности ниже.');
    }
    setBusy(false);
  };

  return <section className="admin-overview">
    <div className="admin-overview-head"><div><span className="workspace-kicker">SONORALAB / DISTRIBUTION</span><h2>SONORA MUSIC</h2><p>Публикация доставленных релизов в собственный стриминговый каталог.</p></div><button onClick={() => { setResult(null); setError(''); }}><RefreshCw size={15}/> Сбросить результат</button></div>
    <div className="admin-detail">
      <h3><Disc3 size={18}/> ПОДГОТОВЛЕННЫЕ РЕЛИЗЫ</h3>
      <p>Эти релизы будут скопированы из приватного хранилища SonoraLab в публичное хранилище SONORA MUSIC.</p>
      {RELEASES.map(release => <article className="verification-row" key={release.title}><div className="verification-artist-avatar"><Disc3 size={18}/></div><div className="verification-artist-info"><b>{release.title}</b><span>{release.artist} · {release.date}</span></div></article>)}
      <button className="button button-dark" disabled={busy} onClick={publish}><UploadCloud size={16}/> {busy ? 'Публикуем релизы…' : 'Опубликовать в SONORA MUSIC'}</button>
      <p className="verification-intro">Действие доступно после входа администратора. Сервер дополнительно проверяет роль и не раскрывает служебный ключ браузеру.</p>
      {error && <p className="admin-error" role="alert"><AlertTriangle size={15}/> {error}</p>}
      {result && <div className="admin-detail"><h3><CheckCircle2 size={18}/> РЕЗУЛЬТАТ ПУБЛИКАЦИИ</h3>{(result.results || []).map(item => <p key={item.id}>{item.ok ? '✓' : '✕'} {RELEASES.find(r => item.id && r.title) ? item.id : item.id} {item.ok ? '— опубликован' : '— ошибка: '+(item.error || 'неизвестная ошибка')}</p>)}</div>}
    </div>
  </section>;
}
