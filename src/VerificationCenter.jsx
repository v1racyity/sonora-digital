import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import { BadgeCheck, CheckCircle2, Clock3, RefreshCw, Send, ShieldCheck, XCircle } from 'lucide-react';

const requirements = [
  { key: 'artist_name', label: 'Указано сценическое имя' },
  { key: 'genre', label: 'Указан музыкальный жанр' },
  { key: 'about', label: 'Заполнено описание артиста' },
  { key: 'avatar_url', label: 'Добавлена фотография профиля' }
];

const statusText = {
  pending: 'На рассмотрении',
  approved: 'Одобрена',
  rejected: 'Отклонена'
};

export function ArtistVerification({ user, profile, onRefreshProfile }) {
  const [requests, setRequests] = useState([]);
  const [deliveredCount, setDeliveredCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [requestResult, releaseResult] = await Promise.all([
      supabase.from('verification_requests').select('id,status,review_note,created_at,reviewed_at').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('release_submissions').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('status', 'delivered')
    ]);
    if (requestResult.error) setError('Не удалось загрузить заявки: ' + requestResult.error.message);
    else setRequests(requestResult.data || []);
    if (releaseResult.error) setError('Не удалось проверить релизы: ' + releaseResult.error.message);
    else setDeliveredCount(releaseResult.count || 0);
    setLoading(false);
  }, [user.id]);

  useEffect(() => { load(); }, [load]);

  const checks = useMemo(() => requirements.map(item => ({
    ...item,
    complete: Boolean(String(profile?.[item.key] || '').trim())
  })).concat([{ key: 'release', label: 'Есть хотя бы один доставленный релиз', complete: deliveredCount > 0 }]), [profile, deliveredCount]);

  const latest = requests[0];
  const pending = requests.some(request => request.status === 'pending');
  const eligible = checks.every(item => item.complete);

  const submit = async () => {
    setSending(true);
    setError('');
    setNotice('');
    const { error: insertError } = await supabase.from('verification_requests').insert({ user_id: user.id });
    if (insertError) {
      setError(insertError.code === '23505'
        ? 'У тебя уже есть заявка на рассмотрении.'
        : insertError.message.includes('row-level security')
          ? 'Не выполнены требования для подачи заявки. Проверь профиль и наличие доставленного релиза.'
          : 'Не удалось отправить заявку: ' + insertError.message);
    } else {
      setNotice('Заявка отправлена. Администрация SONORA DIGITAL рассмотрит её.');
      await load();
    }
    setSending(false);
  };

  return <section className="artist-feature-panel verification-center">
    <div className="artist-feature-heading">
      <div><span className="workspace-kicker">SONORA VERIFIED</span><h2>ПОЛУЧИТЬ ВЕРИФИКАЦИЮ</h2></div>
      <button className="community-icon-button" onClick={() => { load(); onRefreshProfile?.(); }} disabled={loading} aria-label="Обновить"><RefreshCw size={15}/></button>
    </div>
    <p className="verification-description">Выполни требования и отправь заявку. Финальное решение всегда принимает администрация SONORA DIGITAL.</p>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {notice && <p className="artist-success"><CheckCircle2 size={16}/>{notice}</p>}
    {profile?.is_verified ? <div className="verification-state verification-approved"><BadgeCheck size={25}/><div><b>Твой профиль подтверждён</b><span>У тебя уже есть официальная отметка SONORA VERIFIED.</span></div></div> : null}
    {latest && !profile?.is_verified && <div className={'verification-state verification-' + latest.status}>
      {latest.status === 'approved' ? <CheckCircle2 size={22}/> : latest.status === 'rejected' ? <XCircle size={22}/> : <Clock3 size={22}/>}
      <div><b>{statusText[latest.status] || 'Заявка'}</b><span>{latest.status === 'pending' ? 'Администрация проверяет твой профиль. Повторно отправлять заявку не нужно.' : latest.status === 'rejected' ? (latest.review_note || 'Можно исправить профиль и подать заявку повторно.') : 'Решение принято администрацией.'}</span></div>
    </div>}
    {!profile?.is_verified && <>
      <div className="verification-checklist">
        <div className="verification-checklist-title"><b>Требования для подачи</b><span>{checks.filter(item => item.complete).length} / {checks.length}</span></div>
        {checks.map(item => <div className="verification-check" key={item.key}>
          {item.complete ? <CheckCircle2 size={17}/> : <span className="verification-empty-dot"/>}
          <span>{item.label}</span>
          <small>{item.complete ? 'Готово' : 'Не выполнено'}</small>
        </div>)}
      </div>
      <div className="verification-actions">
        <button className="button button-dark" onClick={submit} disabled={!eligible || pending || sending || loading}>
          <Send size={15}/>{sending ? 'Отправляем...' : pending ? 'Заявка на рассмотрении' : latest?.status === 'rejected' ? 'Подать повторно' : 'Подать заявку на Verified'}
        </button>
        {!eligible && <p>Заполни профиль и добавь хотя бы один релиз, доставленный на музыкальные площадки. После этого кнопка подачи станет доступна.</p>}
      </div>
    </>}
    <p className="verification-footnote">Верификация бесплатная. Подача заявки не гарантирует получение значка: каждая заявка проходит финальную проверку администрации.</p>
  </section>;
}

export function AdminVerification() {
  const [requests, setRequests] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [requestResult, profileResult] = await Promise.all([
      supabase.from('verification_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('artist_profiles').select('user_id,artist_name,country,genre,about,avatar_url,music_links,is_verified')
    ]);
    if (requestResult.error) setError('Не удалось загрузить заявки на верификацию. Выполни SQL-миграцию 0.6: ' + requestResult.error.message);
    else setRequests(requestResult.data || []);
    if (profileResult.error) setError('Не удалось загрузить профили: ' + profileResult.error.message);
    else setProfiles(Object.fromEntries((profileResult.data || []).map(profile => [profile.user_id, profile])));
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const review = async (request, decision) => {
    setBusyId(request.id);
    setError('');
    setNotice('');
    const { error: reviewError } = await supabase.rpc('sonora_review_verification', {
      p_request_id: request.id,
      p_decision: decision,
      p_note: (notes[request.id] || '').trim() || null
    });
    if (reviewError) {
      setError('Не удалось сохранить решение: ' + reviewError.message);
    } else {
      setNotice(decision === 'approved' ? 'Верификация одобрена, галочка выдана.' : 'Заявка отклонена. Артист сможет подать её повторно.');
      await load();
    }
    setBusyId('');
  };

  const pending = requests.filter(request => request.status === 'pending');
  const history = requests.filter(request => request.status !== 'pending');

  return <section className="admin-verification-queue">
    <div className="admin-list-head"><h2>ЗАЯВКИ НА VERIFIED</h2><button onClick={load} disabled={loading}><RefreshCw size={15}/> Обновить</button></div>
    <p className="verification-intro">Проверь профиль и релизы артиста. При одобрении система автоматически выдаст существующую галочку VERIFIED.</p>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {notice && <p className="artist-success">{notice}</p>}
    {loading ? <p className="admin-empty">Загружаем заявки...</p> : pending.length === 0 ? <p className="admin-empty">Новых заявок на верификацию пока нет.</p> :
      <div className="verification-request-list">{pending.map(request => {
        const artist = profiles[request.user_id] || {};
        return <article className="verification-request-card" key={request.id}>
          <div className="verification-request-head">
            <div><b>{artist.artist_name || 'Артист SONORA'}</b><span>{[artist.country, artist.genre].filter(Boolean).join(' · ') || 'Информация не указана'}</span></div>
            <span className="verification-request-date">{new Date(request.created_at).toLocaleDateString('ru-RU')}</span>
          </div>
          <div className="verification-request-details">
            <div><small>ОБ АРТИСТЕ</small><p>{artist.about || 'Не заполнено'}</p></div>
            <div><small>МУЗЫКАЛЬНЫЕ ССЫЛКИ</small><p>{artist.music_links || 'Не указаны'}</p></div>
            <div><small>ФОТО ПРОФИЛЯ</small><p>{artist.avatar_url ? <a href={artist.avatar_url} target="_blank" rel="noreferrer">Открыть фотографию</a> : 'Не добавлено'}</p></div>
          </div>
          <label className="verification-review-note">Комментарий / причина отказа<textarea rows="2" value={notes[request.id] || ''} onChange={event => setNotes(current => ({ ...current, [request.id]: event.target.value }))} placeholder="Напиши комментарий артисту..."/></label>
          <div className="admin-actions">
            <button className="admin-approve" disabled={Boolean(busyId)} onClick={() => review(request, 'approved')}><CheckCircle2 size={15}/> Одобрить и выдать галочку</button>
            <button className="admin-reject" disabled={Boolean(busyId)} onClick={() => review(request, 'rejected')}><XCircle size={15}/> Отклонить</button>
          </div>
        </article>;
      })}</div>}
    {history.length > 0 && <div className="verification-history">
      <h3>ИСТОРИЯ РЕШЕНИЙ</h3>
      {history.map(request => <div className="verification-history-row" key={request.id}>
        <span>{profiles[request.user_id]?.artist_name || 'Артист SONORA'}</span>
        <b className={'verification-history-status ' + request.status}>{statusText[request.status] || request.status}</b>
        <small>{request.review_note || '—'}</small>
      </div>)}
    </div>}
  </section>;
}
