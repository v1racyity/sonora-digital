import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import { ArrowUpRight, CalendarDays, CheckCircle2, Clock3, Disc3, FilePlus2, RefreshCw, Sparkles } from 'lucide-react';

const statusNames = {
  pending: 'На проверке', review: 'На проверке', approved: 'Одобрен',
  accepted: 'Одобрен', processing: 'В работе', scheduled: 'Запланирован',
  delivered: 'Доставлен', rejected: 'Нужны исправления'
};
const dateLabel = value => value ? new Date(value + (value.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Дата не назначена';

export default function ArtistOverview({ user, profile, onNavigate }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    const { data, error: queryError } = await supabase
      .from('release_submissions')
      .select('id,track_title,release_type,status,release_date,created_at,updated_at,admin_comment')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100);
    if (queryError) setError('Не удалось загрузить обзор релизов: ' + queryError.message);
    else setRows(data || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, [user.id]);

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = useMemo(() => rows
    .filter(row => row.release_date && row.release_date >= today && row.status !== 'rejected')
    .sort((a, b) => a.release_date.localeCompare(b.release_date))[0], [rows, today]);
  const delivered = rows.filter(row => row.status === 'delivered').length;
  const attention = rows.filter(row => row.status === 'rejected').length;
  const inProgress = rows.filter(row => !['delivered', 'rejected'].includes(row.status)).length;
  const recent = rows.slice(0, 5);

  return <section className="artist-overview">
    <div className="artist-overview-heading">
      <div><span className="workspace-kicker">SONORALAB / ARTIST OVERVIEW</span><h2>ТВОЯ МУЗЫКА. ТВОЙ ПРОГРЕСС.</h2><p>Всё важное о твоих релизах и работе с лейблом — в одном месте.</p></div>
      <button className="community-icon-button" onClick={load} disabled={loading} aria-label="Обновить обзор"><RefreshCw size={16}/></button>
    </div>
    <div className="artist-overview-welcome">
      <div><span>WELCOME BACK</span><h3>{profile.artist_name || 'АРТИСТ SONORA'}</h3><p>Продолжай развивать свой каталог вместе с SonoraLab.</p></div>
      <Sparkles size={30}/>
    </div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <div className="artist-overview-metrics">
      <article><Disc3/><span>Всего релизов</span><b>{loading ? '—' : rows.length}</b></article>
      <article><Clock3/><span>В работе</span><b>{loading ? '—' : inProgress}</b></article>
      <article><CheckCircle2/><span>Доставлено</span><b>{loading ? '—' : delivered}</b></article>
      <article><Sparkles/><span>Требуют внимания</span><b>{loading ? '—' : attention}</b></article>
    </div>
    <div className="artist-overview-grid">
      <article className="artist-overview-card artist-overview-next">
        <span className="workspace-kicker">NEXT RELEASE</span>
        <div className="artist-overview-card-icon"><CalendarDays size={20}/></div>
        {upcoming ? <><h3>{upcoming.track_title}</h3><p>{dateLabel(upcoming.release_date)}</p><span className={"release-status status-" + upcoming.status}>{statusNames[upcoming.status] || upcoming.status}</span></> : <><h3>Пока нет ближайшего релиза</h3><p>Добавь дату выхода при отправке следующей работы.</p></>}
        <button className="text-link" onClick={() => onNavigate('calendar')}>Открыть календарь <ArrowUpRight size={15}/></button>
      </article>
      <article className="artist-overview-card">
        <span className="workspace-kicker">QUICK ACTIONS</span>
        <h3>БЫСТРЫЙ ДОСТУП</h3>
        <button onClick={() => onNavigate('releases')}><FilePlus2 size={17}/> Отправить новый релиз <ArrowUpRight size={14}/></button>
        <button onClick={() => onNavigate('smartlinks')}><ArrowUpRight size={17}/> Создать Smart Link <ArrowUpRight size={14}/></button>
        <button onClick={() => onNavigate('support')}><Sparkles size={17}/> Связаться с поддержкой <ArrowUpRight size={14}/></button>
      </article>
    </div>
    <div className="artist-overview-recent">
      <div className="artist-overview-section-head"><div><span className="workspace-kicker">RECENT ACTIVITY</span><h3>ПОСЛЕДНИЕ РЕЛИЗЫ</h3></div><button onClick={() => onNavigate('releases')}>Весь каталог <ArrowUpRight size={14}/></button></div>
      {loading ? <p className="admin-empty">Загружаем данные...</p> : recent.length ? recent.map(row => <article className="artist-overview-release" key={row.id}>
        <div className="artist-overview-release-icon"><Disc3 size={18}/></div>
        <div><b>{row.track_title}</b><span>{row.release_type === 'single' ? 'Сингл' : row.release_type === 'ep' ? 'EP' : 'Альбом'} · {dateLabel(row.created_at)}</span>{row.admin_comment && <small>{row.admin_comment}</small>}</div>
        <span className={'release-status status-' + row.status}>{statusNames[row.status] || row.status}</span>
      </article>) : <p className="admin-empty">Здесь появится история твоих релизов после первой отправки.</p>}
    </div>
  </section>;
}
