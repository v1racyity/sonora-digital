import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import './label-features.css';
import {
  Award, BarChart3, CalendarDays, Check, ChevronRight, Clock3, Disc3,
  Eye, Music2, RefreshCw, Send, Sparkles, Star, Users, Printer
} from 'lucide-react';

const tabs = [
  ['charts', 'SONORA Charts', BarChart3],
  ['premieres', 'Premiere', CalendarDays],
  ['radar', 'SONORA Radar', Users],
  ['timeline', 'Release Timeline', Clock3],
  ['showcase', 'Showcase', Star],
  ['certificates', 'Certificates', Award]
];
const statusNames = {
  submitted: 'Отправлен', in_review: 'На проверке', needs_changes: 'Нужны правки',
  approved: 'Одобрен', delivered: 'Доставлен', rejected: 'Отклонён'
};
const typeName = value => value === 'album' ? 'Альбом' : value === 'ep' ? 'EP' : 'Сингл';

export default function LabelFeatures({ user, mode = 'artist' }) {
  const isAdmin = mode === 'admin';
  const [tab, setTab] = useState('charts');
  const [data, setData] = useState({ charts: [], premieres: [], radar: [], timeline: [], showcase: [], certificates: [], releases: [], artists: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [certificateUser, setCertificateUser] = useState('');
  const [certificateTitle, setCertificateTitle] = useState('SONORA DIGITAL — ARTIST RECOGNITION');
  const [certificateText, setCertificateText] = useState('За вклад в развитие независимой музыки и творческий путь вместе с SONORA DIGITAL.');
  const [selectedCertificate, setSelectedCertificate] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError(''); setNotice('');
    const [charts, premieres, radar, showcase, timeline, certificates] = await Promise.all([
      supabase.rpc('sonora_get_charts'),
      supabase.rpc('sonora_get_premieres'),
      supabase.rpc('sonora_get_radar'),
      supabase.rpc('sonora_get_showcase'),
      supabase.rpc('sonora_get_timeline', { target_user: isAdmin ? null : user.id }),
      supabase.from('artist_certificates').select('*').order('issued_at', { ascending: false })
    ]);
    const results = { charts, premieres, radar, showcase, timeline, certificates };
    const failed = Object.entries(results).find(([, result]) => result.error);
    if (failed) setError('Не удалось загрузить раздел «' + failed[0] + '»: ' + failed[1].error.message);
    setData(old => ({
      ...old,
      charts: charts.data || [],
      premieres: premieres.data || [],
      radar: radar.data || [],
      showcase: showcase.data || [],
      timeline: timeline.data || [],
      certificates: certificates.data || []
    }));
    if (isAdmin) {
      const [releases, artists] = await Promise.all([
        supabase.from('release_submissions').select('id,user_id,artist_name,track_title,status,release_type,release_date,showcase_featured').order('created_at', { ascending: false }),
        supabase.from('artist_profiles').select('user_id,artist_name').order('artist_name')
      ]);
      if (releases.error) setError('Не удалось загрузить релизы: ' + releases.error.message);
      if (artists.error) setError('Не удалось загрузить артистов: ' + artists.error.message);
      setData(old => ({ ...old, releases: releases.data || [], artists: artists.data || [] }));
    }
    setLoading(false);
  }, [isAdmin, user.id]);

  useEffect(() => { load(); }, [load]);

  const visibleCertificates = useMemo(
    () => isAdmin ? data.certificates : data.certificates.filter(item => item.user_id === user.id),
    [data.certificates, isAdmin, user.id]
  );

  const toggleShowcase = async release => {
    setBusy(true); setError(''); setNotice('');
    const next = !release.showcase_featured;
    const { error: updateError } = await supabase.from('release_submissions')
      .update({ showcase_featured: next }).eq('id', release.id);
    if (updateError) setError('Не удалось изменить подборку: ' + updateError.message);
    else { setNotice(next ? 'Релиз добавлен в SONORA Showcase.' : 'Релиз убран из Showcase.'); await load(); }
    setBusy(false);
  };

  const issueCertificate = async event => {
    event.preventDefault();
    const artist = data.artists.find(item => item.user_id === certificateUser);
    if (!artist || !certificateTitle.trim()) return;
    setBusy(true); setError(''); setNotice('');
    const { error: insertError } = await supabase.from('artist_certificates').insert({
      user_id: artist.user_id, artist_name: artist.artist_name,
      title: certificateTitle.trim(), description: certificateText.trim() || null,
      issued_by: user.id
    });
    if (insertError) setError('Не удалось выдать сертификат: ' + insertError.message);
    else { setNotice('Сертификат выдан артисту ' + artist.artist_name + '.'); setCertificateUser(''); await load(); }
    setBusy(false);
  };

  const printCertificate = certificate => {
    setSelectedCertificate(certificate);
    window.setTimeout(() => window.print(), 100);
  };

  const heading = tabs.find(item => item[0] === tab)?.[1] || 'SONORA';
  return <section className="label-features">
    <div className="label-features-heading">
      <div><span className="workspace-kicker">{isAdmin ? 'SONORA CONTROL ROOM / LABEL TOOLS' : 'SONORA DIGITAL / LABEL EXPERIENCE'}</span><h2>{heading}</h2></div>
      <button className="community-icon-button" onClick={load} disabled={loading} aria-label="Обновить"><RefreshCw size={15}/></button>
    </div>
    <div className="label-feature-tabs">
      {tabs.map(([key, label, Icon]) => <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}><Icon size={15}/>{label}</button>)}
    </div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {notice && <p className="artist-success"><Check size={15}/>{notice}</p>}
    {loading ? <div className="release-empty">Загружаем SONORA...</div> : <>
      {tab === 'charts' && <div className="label-chart-list">
        <div className="label-feature-intro"><BarChart3/><div><b>Внутренний чарт SONORA</b><p>Рейтинг по количеству доставленных релизов. Это статистика каталога лейбла, не данные о прослушиваниях.</p></div></div>
        {data.charts.length ? data.charts.map((item, index) => <article className="label-chart-row" key={item.artist_name}><span className="label-rank">{String(index + 1).padStart(2, '0')}</span><div><b>{item.artist_name}</b><span>{item.latest_release ? 'Последний релиз: ' + item.latest_release : 'Каталог SONORA'}</span></div><strong>{item.delivered_count} <small>рел.</small></strong></article>) : <div className="release-empty"><Disc3/><b>ЧАРТ ПОКА ПУСТ</b><span>Он заполнится после доставки релизов.</span></div>}
      </div>}
      {tab === 'premieres' && <div className="label-card-grid">
        {data.premieres.length ? data.premieres.map(item => <article className="label-info-card" key={item.id}><span className="label-card-icon"><CalendarDays/></span><small>{new Date(item.release_date + 'T00:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}</small><h3>{item.track_title}</h3><p>{item.artist_name} · {typeName(item.release_type)}</p><span className="label-status">{statusNames[item.status] || item.status}</span></article>) : <div className="release-empty"><CalendarDays/><b>БЛИЖАЙШИХ ПРЕМЬЕР НЕТ</b><span>Здесь появятся релизы с подтверждённой датой выхода.</span></div>}
      </div>}
      {tab === 'radar' && <div className="label-radar-grid">
        {data.radar.length ? data.radar.map(item => <article className="label-radar-card" key={item.artist_name}><div className="label-radar-avatar">{item.avatar_url ? <img src={item.avatar_url} alt=""/> : <Users/>}</div><div><b>{item.artist_name}</b><span>{[item.genre, item.country].filter(Boolean).join(' · ') || 'Артист SONORA'}</span>{item.is_verified && <small><Check size={12}/> SONORA VERIFIED</small>}</div><strong>{item.delivered_count} рел.</strong></article>) : <div className="release-empty"><Users/><b>SONORA RADAR</b><span>Артисты появятся здесь.</span></div>}
      </div>}
      {tab === 'timeline' && <div className="label-timeline">
        {data.timeline.length ? data.timeline.map(item => <article className="label-timeline-item" key={item.id}><span className="label-timeline-dot"/><div><time>{new Date(item.changed_at).toLocaleString('ru-RU')}</time><b>{item.track_title}</b><span>{item.artist_name}</span><p>{item.old_status ? statusNames[item.old_status] + ' → ' : ''}{statusNames[item.new_status] || item.new_status}</p></div></article>) : <div className="release-empty"><Clock3/><b>ИСТОРИЯ ПОКА ПУСТА</b><span>Изменения статусов релизов будут отображаться здесь.</span></div>}
      </div>}
      {tab === 'showcase' && <div className="label-showcase-grid">
        {data.showcase.length ? data.showcase.map(item => <article className="label-showcase-card" key={item.id}><div className="label-showcase-cover"><Disc3/></div><div><span>SONORA PICK</span><h3>{item.track_title}</h3><p>{item.artist_name} · {typeName(item.release_type)}</p><small>{item.genre || 'SONORA DIGITAL'}</small></div></article>) : <div className="release-empty"><Star/><b>SHOWCASE СКОРО ОТКРОЕТСЯ</b><span>Здесь появятся избранные релизы лейбла.</span></div>}
        {isAdmin && <div className="label-admin-featured"><h3>УПРАВЛЕНИЕ SHOWCASE</h3>{data.releases.filter(r => r.status === 'delivered').map(release => <label key={release.id}><span><b>{release.track_title}</b><small>{release.artist_name}</small></span><input type="checkbox" checked={!!release.showcase_featured} onChange={() => toggleShowcase(release)} disabled={busy}/></label>)}</div>}
      </div>}
      {tab === 'certificates' && <div className="label-certificates">
        {isAdmin && <form className="label-certificate-form" onSubmit={issueCertificate}><h3>ВЫДАТЬ СЕРТИФИКАТ</h3><label>Артист<select required value={certificateUser} onChange={e => setCertificateUser(e.target.value)}><option value="">Выбери артиста</option>{data.artists.map(artist => <option key={artist.user_id} value={artist.user_id}>{artist.artist_name}</option>)}</select></label><label>Название сертификата<input value={certificateTitle} onChange={e => setCertificateTitle(e.target.value)} maxLength={140}/></label><label>Описание<textarea rows={3} value={certificateText} onChange={e => setCertificateText(e.target.value)} maxLength={600}/></label><button className="button button-dark" disabled={busy || !certificateUser}><Award size={15}/> Выдать сертификат</button></form>}
        <div className="label-certificate-grid">{visibleCertificates.length ? visibleCertificates.map(item => <article className="label-certificate-card" key={item.id}><span><Award size={27}/></span><small>SONORA DIGITAL · OFFICIAL CERTIFICATE</small><h3>{item.title}</h3><b>{item.artist_name}</b><p>{item.description}</p><time>{new Date(item.issued_at).toLocaleDateString('ru-RU')}</time><button onClick={() => printCertificate(item)}><Printer size={14}/> Печать / PDF</button></article>) : <div className="release-empty"><Award/><b>СЕРТИФИКАТОВ ПОКА НЕТ</b><span>Выданные сертификаты появятся в этом разделе.</span></div>}</div>
      </div>}
    </>}
    {selectedCertificate && <div className="label-print-certificate"><div><span>SONORA DIGITAL</span><small>OFFICIAL CERTIFICATE</small><h1>{selectedCertificate.title}</h1><h2>{selectedCertificate.artist_name}</h2><p>{selectedCertificate.description}</p><footer>ISSUED {new Date(selectedCertificate.issued_at).toLocaleDateString('ru-RU')} · SONORA DIGITAL</footer></div></div>}
  </section>;
}
