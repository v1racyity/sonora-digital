import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import AdminReleases from './AdminReleases.jsx';
import AdminExperience from './AdminExperience.jsx';
import AdminSupport from './AdminSupport.jsx';
import LabelFeatures from './LabelFeatures.jsx';
import { AdminVerification } from './VerificationCenter.jsx';
import { ArrowLeft, Check, X, RefreshCw, LogOut, ShieldCheck, Clock3, Users, BadgeCheck } from 'lucide-react';

const statusLabel = (status) => status === 'approved' ? 'Одобрена' : status === 'rejected' ? 'Отклонена' : 'Ожидает';

export default function AdminPanel({ onHome }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState(null);
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createBusy, setCreateBusy] = useState(false);
  const [createMessage, setCreateMessage] = useState('');
  const [activeSection, setActiveSection] = useState('applications');
  const [metrics, setMetrics] = useState({ artists: 0, releases: 0 });
  const [artistRows, setArtistRows] = useState([]);
  const [artistLoading, setArtistLoading] = useState(false);

  const loadMetrics = async () => {
    const [artists, releases] = await Promise.all([
      supabase.from('artist_profiles').select('*', { count: 'exact', head: true }),
      supabase.from('release_submissions').select('*', { count: 'exact', head: true })
    ]);
    setMetrics({ artists: artists.count || 0, releases: releases.count || 0 });
  };

  const loadArtistProfiles = async () => {
    setArtistLoading(true);
    setError('');
    const { data, error: queryError } = await supabase
      .from('artist_profiles')
      .select('user_id,artist_name,country,genre,is_verified')
      .order('artist_name', { ascending: true });
    if (queryError) setError('Не удалось загрузить артистов. Проверь SQL-права администратора.');
    else setArtistRows(data || []);
    setArtistLoading(false);
  };

  const toggleArtistVerification = async (artist) => {
    setBusy(true);
    setError('');
    const nextValue = !artist.is_verified;
    const { error: updateError } = await supabase
      .from('artist_profiles')
      .update({ is_verified: nextValue })
      .eq('user_id', artist.user_id);
    if (updateError) {
      setError('Не удалось изменить верификацию. Проверь SQL-права администратора.');
    } else {
      setArtistRows(current => current.map(row =>
        row.user_id === artist.user_id ? { ...row, is_verified: nextValue } : row
      ));
    }
    setBusy(false);
  };

  const loadApplications = async () => {
    setLoading(true);
    setError('');
    const { data, error: queryError } = await supabase.from('artist_applications').select('*').order('created_at', { ascending: false });
    if (queryError) setError('Не удалось загрузить заявки. Проверьте права доступа и настройки Supabase.');
    else setRows(data || []);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      const current = data.session?.user;
      if (!active || !current) return;
      if (current.app_metadata?.role !== 'admin') {
        await supabase.auth.signOut();
        setError('У этой учётной записи нет прав администратора.');
        return;
      }
      setUser(current);
      await Promise.all([loadApplications(), loadMetrics()]);
    });
    return () => { active = false; };
  }, []);

  const signIn = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) {
      setError('Не удалось войти. Проверьте email и пароль.');
      setLoading(false);
      return;
    }
    if (data.user?.app_metadata?.role !== 'admin') {
      await supabase.auth.signOut();
      setError('Вход запрещён: аккаунту не назначена роль администратора.');
      setLoading(false);
      return;
    }
    setUser(data.user);
    await Promise.all([loadApplications(), loadMetrics()]);
  };


  const createArtist = async (application) => {
    if (!createPassword || createPassword.length < 8) {
      setError('Пароль должен содержать не менее 8 символов.');
      return;
    }
    setCreateBusy(true);
    setError('');
    setCreateMessage('');
    const { data, error: createError } = await supabase.functions.invoke('create-artist', {
      body: { application_id: application.id, password: createPassword }
    });
    if (createError || data?.error) {
      setError(data?.error || createError?.message || 'Не удалось создать аккаунт артиста.');
    } else {
      setCreateMessage(`Аккаунт создан: ${application.email}. Передай артисту этот email и заданный пароль.`);
      setCreatePassword('');
    }
    setCreateBusy(false);
  };

  const changeStatus = async (id, status) => {
    setBusy(true);
    setError('');
    const { error: updateError } = await supabase.from('artist_applications').update({ status }).eq('id', id);
    if (updateError) setError('Не удалось изменить статус. Проверьте SQL-политики Supabase.');
    else {
      await loadApplications();
      setSelected(null);
    }
    setBusy(false);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setRows([]);
    setSelected(null);
  };

  if (!user) return <main className="inner-page admin-page">
    <section className="admin-login">
      <div className="admin-symbol"><ShieldCheck size={27}/></div>
      <div className="eyebrow">SONORA DIGITAL / SECURE ADMIN</div>
      <h1>АДМИНИСТРАЦИЯ.</h1>
      <p>Вход в закрытую панель управления заявками артистов.</p>
      <form onSubmit={signIn}>
        <label>Email администратора<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="admin@email.com"/></label>
        <label>Пароль<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Пароль"/></label>
        <button className="button button-dark submit-button" disabled={loading}>{loading ? 'Проверяем...' : 'Войти в панель'} <ShieldCheck size={16}/></button>
      </form>
      {error && <p className="admin-error" role="alert">{error}</p>}
      <button className="back-link" onClick={onHome}><ArrowLeft size={15}/> Вернуться на сайт</button>
    </section>
  </main>;

  const pending = rows.filter(r => !r.status || r.status === 'pending').length;
  return <main className="inner-page admin-page">
    <div className="admin-heading">
      <div><div className="eyebrow">SONORA DIGITAL / CONTROL ROOM</div><h1>ЗАЯВКИ <em>АРТИСТОВ.</em></h1><p>Закрытая панель управления лейблом</p></div>
      <button className="admin-logout" onClick={logout}><LogOut size={15}/> Выйти</button>
    </div>
    <div className="admin-stats">
      <div><Users/><span>Всего заявок</span><b>{rows.length}</b></div>
      <div><Clock3/><span>Ожидают</span><b>{pending}</b></div>
      <div><Check/><span>Одобрено</span><b>{rows.filter(r=>r.status==='approved').length}</b></div>
      <div><Users/><span>Артисты</span><b>{metrics.artists}</b></div>
      <div><ShieldCheck/><span>Релизы</span><b>{metrics.releases}</b></div>
    </div>
    <div className="admin-section-tabs">
      <button className={activeSection === "applications" ? "active" : ""} onClick={() => { setActiveSection("applications"); setSelected(null); }}>Заявки артистов</button>
      <button className={activeSection === "releases" ? "active" : ""} onClick={() => { setActiveSection("releases"); setSelected(null); }}>Приём релизов</button>
      <button className={activeSection === "verification" ? "active" : ""} onClick={() => { setActiveSection("verification"); setSelected(null); loadArtistProfiles(); }}>Верификация</button>
      <button className={activeSection === "experience" ? "active" : ""} onClick={() => { setActiveSection("experience"); setSelected(null); }}>Тексты и уведомления</button>
      <button className={activeSection === "support" ? "active" : ""} onClick={() => { setActiveSection("support"); setSelected(null); }}>SONORA Messages</button>
      <button className={activeSection === "labeltools" ? "active" : ""} onClick={() => { setActiveSection("labeltools"); setSelected(null); }}>Инструменты SONORA</button>
    </div>
    {activeSection === "labeltools" ? <LabelFeatures user={user} mode="admin" /> : activeSection === "support" ? <AdminSupport user={user} /> : activeSection === "experience" ? <AdminExperience /> : activeSection === "applications" ? <>
    <div className="admin-list-head"><h2>ВХОДЯЩИЕ ЗАЯВКИ</h2><button onClick={loadApplications} disabled={loading}><RefreshCw size={15}/> Обновить</button></div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {loading ? <p className="admin-empty">Загружаем заявки...</p> : rows.length === 0 ? <p className="admin-empty">Заявок пока нет.</p> :
      <div className="admin-applications">{rows.map(row=><article className="admin-application" key={row.id}>
        <button className="admin-application-main" onClick={()=>setSelected(selected?.id===row.id?null:row)}><span className="admin-artist">{row.artist_name || "Без имени"}</span><span className="admin-email">{row.email}</span><span className={"admin-status "+(row.status||"pending")}>{statusLabel(row.status)}</span></button>
        {selected?.id===row.id && <div className="admin-detail"><div><small>СТРАНА</small><p>{row.country || "Не указана"}</p></div><div><small>ЖАНР</small><p>{row.genre || "Не указан"}</p></div><div><small>ССЫЛКИ НА МУЗЫКУ</small><p className="admin-wrap">{row.music_links || "Не указаны"}</p></div><div><small>ОБ АРТИСТЕ</small><p className="admin-wrap">{row.about || "Нет описания"}</p></div>
          <div className="admin-actions"><button className="admin-approve" disabled={busy} onClick={()=>changeStatus(row.id,"approved")}><Check size={15}/> Принять</button><button className="admin-reject" disabled={busy} onClick={()=>changeStatus(row.id,"rejected")}><X size={15}/> Отклонить</button></div>
          {row.status === "approved" && <div className="admin-create-artist"><h3>СОЗДАТЬ КАБИНЕТ АРТИСТА</h3><p>Создай пароль и передай его артисту вместе с email: <b>{row.email}</b></p><label>Временный пароль<input type="password" minLength={8} autoComplete="new-password" value={createPassword} onChange={e=>setCreatePassword(e.target.value)} placeholder="Не менее 8 символов"/></label><button className="button button-dark" disabled={createBusy} onClick={()=>createArtist(row)}>{createBusy ? "Создаём..." : "Создать аккаунт"} <Check size={15}/></button>{createMessage && <p className="artist-success">{createMessage}</p>}</div>}
        </div>}
      </article>)}</div>}
    </> : activeSection === "releases" ? <AdminReleases /> : <>
      <AdminVerification />
      <div className="admin-list-head">
        <h2>SONORA VERIFIED</h2>
        <button onClick={loadArtistProfiles} disabled={artistLoading}><RefreshCw size={15}/> Обновить</button>
      </div>
      <p className="verification-intro">Выдавай официальный значок подтверждённым артистам SONORA DIGITAL. Решение принимает только администрация.</p>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {artistLoading ? <p className="admin-empty">Загружаем артистов...</p> : artistRows.length === 0 ? <p className="admin-empty">Артисты не найдены.</p> :
        <div className="verification-list">{artistRows.map(artist => <article className="verification-row" key={artist.user_id}>
          <div className="verification-artist-info">
            <b>{artist.artist_name || 'Артист SONORA'}</b>
            <span>{[artist.country, artist.genre].filter(Boolean).join(' · ') || 'Информация не указана'}</span>
          </div>
          {artist.is_verified && <span className="sonora-verified"><BadgeCheck size={15}/> VERIFIED</span>}
          <button className={artist.is_verified ? "verification-remove" : "verification-grant"} disabled={busy} onClick={() => toggleArtistVerification(artist)}>
            {artist.is_verified ? 'Снять значок' : 'Выдать VERIFIED'}
          </button>
        </article>)}</div>}
    </>}
    <button className="back-link" onClick={onHome}><ArrowLeft size={15}/> На главную</button>
  </main>;
}
