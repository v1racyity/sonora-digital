import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import AdminReleases from './AdminReleases.jsx';
import AdminPlaylists from './AdminPlaylists.jsx';
import AdminExperience from './AdminExperience.jsx';
import AdminSupport from './AdminSupport.jsx';
import AdminDistribution from './AdminDistribution.jsx';
import AdminOverview from './AdminOverview.jsx';
import AdminSonoraMusic from './AdminSonoraMusic.jsx';
import AdminActivityLog from './AdminActivityLog.jsx';
import { AdminVerification } from './VerificationCenter.jsx';
import { ArrowLeft, Check, X, RefreshCw, LogOut, ShieldCheck, Clock3, Users, BadgeCheck, Ban, ShieldOff, Music2 } from 'lucide-react';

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
  const [activeSection, setActiveSection] = useState('overview');
  const [metrics, setMetrics] = useState({ artists: 0, releases: 0 });
  const [artistRows, setArtistRows] = useState([]);
  const [artistLoading, setArtistLoading] = useState(false);
  const [banProfiles, setBanProfiles] = useState([]);
  const [banRows, setBanRows] = useState([]);
  const [banLoading, setBanLoading] = useState(false);
  const [banTarget, setBanTarget] = useState(null);
  const [banReason, setBanReason] = useState('');
  const [banDuration, setBanDuration] = useState('7d');
  const [banBusy, setBanBusy] = useState(false);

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
      .select('user_id,artist_name,country,genre,is_verified,avatar_url')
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

  const loadBanData = async () => {
    setBanLoading(true);
    setError('');
    const { data, error: invokeError } = await supabase.functions.invoke('manage-user-ban', { body: { action: 'list' } });
    if (invokeError || data?.error) setError(data?.error || 'Не удалось загрузить пользователей.');
    else {
      setBanProfiles(data.profiles || []);
      setBanRows(data.bans || []);
    }
    setBanLoading(false);
  };

  const submitBan = async () => {
    if (!banTarget || !banReason.trim()) return;
    setBanBusy(true);
    setError('');
    const { data, error: invokeError } = await supabase.functions.invoke('manage-user-ban', {
      body: { action: 'ban', user_id: banTarget.user_id, artist_name: banTarget.artist_name, reason: banReason, duration: banDuration }
    });
    if (invokeError || data?.error) setError(data?.error || 'Не удалось заблокировать пользователя.');
    else {
      setBanTarget(null);
      setBanReason('');
      await loadBanData();
    }
    setBanBusy(false);
  };

  const liftBan = async (ban) => {
    if (!window.confirm('Снять блокировку с этого пользователя?')) return;
    setBanBusy(true);
    setError('');
    const { data, error: invokeError } = await supabase.functions.invoke('manage-user-ban', {
      body: { action: 'unban', user_id: ban.user_id }
    });
    if (invokeError || data?.error) setError(data?.error || 'Не удалось снять блокировку.');
    else await loadBanData();
    setBanBusy(false);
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
    setLoading(false);
    // Не блокируем переход в Control Room ожиданием загрузки таблиц.
    Promise.all([loadApplications(), loadMetrics()]).catch((loadError) => {
      console.error('SONORA admin dashboard load:', loadError);
      setError('Вход выполнен, но не удалось загрузить данные панели. Обнови страницу.');
    });
  };


  const createArtist = async (application) => {
    if (!createPassword || createPassword.length < 8) {
      setError('Пароль должен содержать не менее 8 символов.');
      return;
    }
    setCreateBusy(true);
    setError('');
    setCreateMessage('');
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    if (sessionError || !accessToken) {
      setError('Сессия администратора истекла. Выйди из панели и войди снова.');
      setCreateBusy(false);
      return;
    }
    const { data, error: createError } = await supabase.functions.invoke('create-artist', {
      body: { application_id: application.id, password: createPassword },
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (createError || data?.error) {
      let serverMessage = data?.error;
      if (!serverMessage && createError?.context) {
        try {
          const responseBody = await createError.context.clone().json();
          serverMessage = responseBody?.error || responseBody?.message;
        } catch {
          serverMessage = null;
        }
      }
      setError(serverMessage || createError?.message || 'Не удалось создать аккаунт артиста.');
    } else {
      setCreateMessage(`Аккаунт готов: ${application.email}. Передай артисту этот email и заданный пароль.`);
      setCreatePassword('');
      await Promise.all([loadApplications(), loadMetrics()]);
    }
    setCreateBusy(false);
  };

  const changeStatus = async (id, status) => {
    setBusy(true);
    setError('');
    const { error: updateError } = await supabase.from('artist_applications').update({ status }).eq('id', id);
    if (updateError) {
      setError('Не удалось изменить статус. Проверьте SQL-политики Supabase.');
    } else {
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

  if (!user) return <main className="inner-page admin-page sonora-admin-login-page">
    <section className="admin-login sonora-admin-login">
      <div className="admin-symbol"><ShieldCheck size={27}/></div>
      <div className="eyebrow">SonoraLab / SECURE ADMIN</div>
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
  return <main className="inner-page admin-page sonora-admin-dashboard"><div className="admin-dashboard-shell">
    <header className="admin-heading sonora-admin-topbar">
      <div><div className="eyebrow">SonoraLab / CONTROL ROOM</div><h1>ЗАЯВКИ <em>АРТИСТОВ.</em></h1><p>Закрытая панель управления лейблом</p></div>
      <button className="admin-logout" onClick={logout}><LogOut size={15}/> Выйти</button>
    </header>
    <section className="admin-stats sonora-admin-metrics">
      <div><Users/><span>Всего заявок</span><b>{rows.length}</b></div>
      <div><Clock3/><span>Ожидают</span><b>{pending}</b></div>
      <div><Check/><span>Одобрено</span><b>{rows.filter(r=>r.status==='approved').length}</b></div>
      <div><Users/><span>Артисты</span><b>{metrics.artists}</b></div>
      <div><ShieldCheck/><span>Релизы</span><b>{metrics.releases}</b></div>
    </section>
    <div className="admin-dashboard-body">
    <aside className="admin-section-tabs sonora-admin-sidebar">
      <button className={activeSection === "overview" ? "active" : ""} onClick={() => { setActiveSection("overview"); setSelected(null); }}>Обзор</button>
      <button className={activeSection === "applications" ? "active" : ""} onClick={() => { setActiveSection("applications"); setSelected(null); }}>Заявки артистов</button>
      <button className={activeSection === "releases" ? "active" : ""} onClick={() => { setActiveSection("releases"); setSelected(null); }}>Приём релизов</button>
      <button className={activeSection === "playlists" ? "active" : ""} onClick={() => { setActiveSection("playlists"); setSelected(null); }}>Плейлисты</button>
      <button className={activeSection === "verification" ? "active" : ""} onClick={() => { setActiveSection("verification"); setSelected(null); loadArtistProfiles(); }}>Верификация</button>
      <button className={activeSection === "experience" ? "active" : ""} onClick={() => { setActiveSection("experience"); setSelected(null); }}>Тексты и уведомления</button>
      <button className={activeSection === "support" ? "active" : ""} onClick={() => { setActiveSection("support"); setSelected(null); }}>Поддержка</button>
      <button className={activeSection === "distribution" ? "active" : ""} onClick={() => { setActiveSection("distribution"); setSelected(null); }}>Distribution System</button>
      <button className={activeSection === "sonoraMusic" ? "active" : ""} onClick={() => { setActiveSection("sonoraMusic"); setSelected(null); }}>SONORA MUSIC</button>
      <button className={activeSection === "activity" ? "active" : ""} onClick={() => { setActiveSection("activity"); setSelected(null); }}>Журнал событий</button>
      <button className={activeSection === "bans" ? "active" : ""} onClick={() => { setActiveSection("bans"); setSelected(null); loadBanData(); }}><Ban size={14}/> Баны</button>
    </aside>
    <section className="admin-content sonora-admin-content">
    {activeSection === "sonoraMusic" ? <AdminSonoraMusic /> : activeSection === "overview" ? <AdminOverview onNavigate={setActiveSection}/> : activeSection === "activity" ? <AdminActivityLog /> : activeSection === "bans" ? <>
      <div className="admin-list-head"><h2>УПРАВЛЕНИЕ БЛОКИРОВКАМИ</h2><button onClick={loadBanData} disabled={banLoading}><RefreshCw size={15}/> Обновить</button></div>
      <p className="verification-intro">Блокировка отключает возможность входа в аккаунт. Выдавай её только при наличии обоснованной причины.</p>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {banTarget && <section className="admin-detail ban-editor">
        <h3>БЛОКИРОВКА: {banTarget.artist_name || 'АРТИСТ'}</h3>
        <label>Причина блокировки<textarea rows="3" value={banReason} onChange={e=>setBanReason(e.target.value)} placeholder="Укажи причину для внутреннего журнала"/></label>
        <label>Срок блокировки<select value={banDuration} onChange={e=>setBanDuration(e.target.value)}><option value="1d">1 день</option><option value="7d">7 дней</option><option value="30d">30 дней</option><option value="permanent">Навсегда</option></select></label>
        <div className="admin-actions"><button className="admin-reject" disabled={banBusy || !banReason.trim()} onClick={submitBan}><Ban size={15}/> {banBusy ? 'Применяем...' : 'Подтвердить бан'}</button><button onClick={()=>setBanTarget(null)}>Отмена</button></div>
      </section>}
      {banLoading ? <p className="admin-empty">Загружаем пользователей...</p> : <>
        <h3 className="ban-subhead">ПОЛЬЗОВАТЕЛИ SONORA</h3>
        <div className="verification-list">{banProfiles.map(profile => {
          const activeBan = banRows.find(b => b.user_id === profile.user_id && !b.lifted_at && (!b.expires_at || new Date(b.expires_at) > new Date()));
          return <article className="verification-row" key={profile.user_id}>
            <div className="verification-artist-avatar"><Users size={18}/></div>
            <div className="verification-artist-info"><b>{profile.artist_name || 'Артист SONORA'}</b><span>{profile.country || 'Страна не указана'} · {profile.user_id.slice(0,8)}…</span></div>
            {activeBan ? <><span className="admin-status rejected">ЗАБЛОКИРОВАН</span><button className="verification-grant" disabled={banBusy} onClick={()=>liftBan(activeBan)}><ShieldOff size={14}/> Снять бан</button></> : <button className="verification-remove" onClick={()=>setBanTarget(profile)}><Ban size={14}/> Заблокировать</button>}
          </article>;
        })}</div>
        <h3 className="ban-subhead">ИСТОРИЯ БЛОКИРОВОК</h3>
        <div className="verification-list">{banRows.map(ban=><article className="verification-row" key={ban.id}>
          <div className="verification-artist-info"><b>{ban.artist_name || ban.user_id}</b><span>{ban.reason} · {new Date(ban.banned_at).toLocaleString('ru-RU')} · {ban.duration === 'permanent' ? 'Навсегда' : ban.duration}</span></div>
          <span className={ban.lifted_at ? 'admin-status approved' : 'admin-status rejected'}>{ban.lifted_at ? 'СНЯТ' : 'ВЫДАН'}</span>
        </article>)}</div>
      </>}
    </> : activeSection === "distribution" ? <AdminDistribution /> : activeSection === "support" ? <AdminSupport user={user} /> : activeSection === "experience" ? <AdminExperience /> : activeSection === "applications" ? <>
    <div className="admin-list-head"><h2>ВХОДЯЩИЕ ЗАЯВКИ</h2><button onClick={loadApplications} disabled={loading}><RefreshCw size={15}/> Обновить</button></div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {loading ? <p className="admin-empty">Загружаем заявки...</p> : rows.length === 0 ? <p className="admin-empty">Заявок пока нет.</p> :
      <div className="admin-applications">{rows.map(row=><article className="admin-application" key={row.id}>
        <button className="admin-application-main" onClick={()=>setSelected(selected?.id===row.id?null:row)}><span className="admin-artist">{row.artist_name || "Без имени"}</span><span className="admin-email">{row.email}</span><span className={"admin-status "+(row.status||"pending")}>{statusLabel(row.status)}</span></button>
        {selected?.id===row.id && <div className="admin-detail"><div><small>СТРАНА</small><p>{row.country || "Не указана"}</p></div><div><small>ГОРОД</small><p>{row.city || "Не указан"}</p></div><div><small>ЖАНР</small><p>{row.genre || "Не указан"}</p></div><div><small>ССЫЛКИ НА МУЗЫКУ</small><p className="admin-wrap">{row.music_links || "Не указаны"}</p></div><div><small>ОБ АРТИСТЕ</small><p className="admin-wrap">{row.about || "Нет описания"}</p></div><div><small>МУЗЫКАЛЬНЫЙ ОПЫТ</small><p className="admin-wrap">{row.music_experience || "Не указан"}</p></div><div><small>АУДИТОРИЯ И ПЛОЩАДКИ</small><p className="admin-wrap">{row.audience_and_platforms || "Не указаны"}</p></div><div><small>ЦЕЛИ СОТРУДНИЧЕСТВА</small><p className="admin-wrap">{row.collaboration_goals || "Не указаны"}</p></div>
          <div className="admin-actions"><button className="admin-approve" disabled={busy} onClick={()=>changeStatus(row.id,"approved")}><Check size={15}/> Принять</button><button className="admin-reject" disabled={busy} onClick={()=>changeStatus(row.id,"rejected")}><X size={15}/> Отклонить</button></div>
          {row.status === "approved" && <div className="admin-create-artist"><h3>СОЗДАТЬ КАБИНЕТ АРТИСТА</h3><p>Задай пароль и передай его артисту вместе с email: <b>{row.email}</b>.</p><label>Пароль артиста<input type="password" minLength={8} autoComplete="new-password" value={createPassword} onChange={e=>setCreatePassword(e.target.value)} placeholder="Не менее 8 символов"/></label><button className="button button-dark" disabled={createBusy || createPassword.length < 8} onClick={()=>createArtist(row)}>{createBusy ? "Создаём аккаунт..." : "Создать аккаунт / обновить пароль"} <Check size={15}/></button>{createMessage && <p className="artist-success">{createMessage}</p>}</div>}
        </div>}
      </article>)}</div>}
    </> : activeSection === "releases" ? <AdminReleases /> : activeSection === "playlists" ? <AdminPlaylists /> : <>
      <AdminVerification />
      <div className="admin-list-head">
        <h2>СИСТЕМА «НОТКА»</h2>
        <button onClick={loadArtistProfiles} disabled={artistLoading}><RefreshCw size={15}/> Обновить</button>
      </div>
      <p className="verification-intro">Выдавай или снимай официальный знак «Нотка». Управление доступно только администраторам SonoraLab.</p>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {artistLoading ? <p className="admin-empty">Загружаем артистов...</p> : artistRows.length === 0 ? <p className="admin-empty">Артисты не найдены.</p> :
        <div className="verification-list">{artistRows.map(artist => <article className="verification-row" key={artist.user_id}>
          <div className="verification-artist-avatar">{artist.avatar_url ? <img src={artist.avatar_url} alt=""/> : <Users size={18}/>}</div>
          <div className="verification-artist-info">
            <b>{artist.artist_name || 'Артист SONORA'}</b>
            <span>{[artist.country, artist.genre].filter(Boolean).join(' · ') || 'Информация не указана'}</span>
          </div>
          {artist.is_verified && <span className="sonora-verified"><Music2 size={15}/> НОТКА</span>}
          <button className={artist.is_verified ? "verification-remove" : "verification-grant"} disabled={busy} onClick={() => toggleArtistVerification(artist)}>
            {artist.is_verified ? 'Снять значок' : 'Выдать «Нотку»'}
          </button>
        </article>)}</div>}
    </>}
    </section>
    </div>
    <button className="back-link sonora-admin-home" onClick={onHome}><ArrowLeft size={15}/> На главную</button>
    </div>
  </main>;
}
