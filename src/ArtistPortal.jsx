import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import ArtistCommunity from './ArtistCommunity.jsx';
import ArtistReleases from './ArtistReleases.jsx';
import ArtistAlbums from './ArtistAlbums.jsx';
import ArtistCalendar from './ArtistCalendar.jsx';
import ArtistOverview from './ArtistOverview.jsx';
import ArtistPlaylists from './ArtistPlaylists.jsx';
import ArtistKaraoke from './ArtistKaraoke.jsx';
import ArtistExperience from './ArtistExperience.jsx';
import ArtistAnalytics from './ArtistAnalytics.jsx';
import ArtistDistribution from './ArtistDistribution.jsx';
import ArtistSmartLinks from './SmartLinks.jsx';
import { ArtistVerification } from './VerificationCenter.jsx';
import { ArrowLeft, ArrowUpRight, AudioLines, Check, LogOut, UserRound, MoreVertical, Disc3, Album, UserRoundPen, MessageCircle, Newspaper, Music2, FileText, BarChart3, Bell, Award, Library, Link2, Wallet, CalendarDays, Radio, Sparkles } from 'lucide-react';

const emptyProfile = { artist_name: '', country: '', genre: '', music_links: '', about: '', avatar_url: '', instagram_url: '', spotify_url: '', youtube_url: '', is_verified: false };

export default function ArtistPortal({ onHome, onAdmin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(emptyProfile);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [moreOpen, setMoreOpen] = useState(false);

  const loadProfile = async (currentUser) => {
    const { data, error: profileError } = await supabase
      .from('artist_profiles')
      .select('artist_name,country,genre,music_links,about,avatar_url,instagram_url,spotify_url,youtube_url,is_verified')
      .eq('user_id', currentUser.id)
      .maybeSingle();
    if (profileError) {
      setError('Не удалось загрузить профиль. Проверь настройки таблицы artist_profiles в Supabase.');
      return;
    }
    if (!data) {
      setError('Профиль не найден. Обратись в SonoraLab.');
      return;
    }
    setProfile({ ...emptyProfile, ...data });
  };

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(async ({ data }) => {
      const current = data.session?.user;
      if (!active || !current) return;
      if (current.app_metadata?.role === 'admin') {
        setError('Это аккаунт администратора. Для входа в Control Room используй раздел «Администратор».');
        return;
      }
      setUser(current);
      await loadProfile(current);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session) setUser(null);
      else if (session.user && session.user.app_metadata?.role !== 'admin') {
        setUser(session.user);
        loadProfile(session.user);
      }
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (authError) setError('Не удалось войти. Проверь email и пароль.');
    else if (data.user?.app_metadata?.role === 'admin') {
      await supabase.auth.signOut();
      setError('Это аккаунт администратора. Используй вкладку «Администратор».');
    } else {
      setUser(data.user);
      await loadProfile(data.user);
    }
    setLoading(false);
  };

    const saveProfile = async (event) => {
    event.preventDefault();
    if (!user?.id || saving) return;
    setSaving(true);
    setError('');
    setMessage('');

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 20000);

    try {
      const { data, error: saveError } = await supabase
        .from('artist_profiles')
        .update({
          artist_name: profile.artist_name.trim(),
          country: profile.country.trim() || null,
          genre: profile.genre.trim() || null,
          music_links: profile.music_links.trim() || null,
          about: profile.about.trim() || null,
          avatar_url: profile.avatar_url.trim() || null,
          instagram_url: profile.instagram_url.trim() || null,
          spotify_url: profile.spotify_url.trim() || null,
          youtube_url: profile.youtube_url.trim() || null,
        })
        .eq('user_id', user.id)
        .select('user_id')
        .maybeSingle()
        .abortSignal(controller.signal);

      if (saveError) {
        if (saveError.name === 'AbortError' || saveError.message?.toLowerCase().includes('abort')) {
          setError('Сервер не ответил за 20 секунд. Проверь интернет и попробуй сохранить профиль ещё раз.');
        } else {
          console.error('SONORA profile update:', saveError);
          setError('Не удалось сохранить профиль: ' + (saveError.message || 'ошибка Supabase'));
        }
      } else if (!data) {
        setError('Профиль не был обновлён. Проверь доступ к своей записи в Supabase.');
      } else {
        setMessage('Профиль успешно обновлён.');
      }
    } catch (saveError) {
      console.error('SONORA profile update:', saveError);
      setError(saveError.name === 'AbortError'
        ? 'Сервер не ответил за 20 секунд. Проверь интернет и попробуй снова.'
        : 'Не удалось сохранить профиль. Попробуй ещё раз.');
    } finally {
      window.clearTimeout(timeoutId);
      setSaving(false);
    }
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setPassword('');
    setProfile(emptyProfile);
    setMessage('');
    setError('');
  };

  if (user && user.app_metadata?.role !== 'admin') {
    return <main className="inner-page artist-dashboard sonora-artist-dashboard">
      <div className="artist-dashboard-head sonora-artist-topbar">
        <div>
          <div className="eyebrow"><span className="eyebrow-line"/> SonoraLab / ARTIST PORTAL</div>
          <h1>ТВОЙ <em>КАБИНЕТ.</em></h1>
          <p>{user.email}</p>
        </div>
        <button className="admin-logout" onClick={logout}><LogOut size={15}/> Выйти</button>
      </div>
      <div className="artist-welcome sonora-artist-hero">
        <div className="artist-avatar">{profile.avatar_url ? <img src={profile.avatar_url} alt="Аватар артиста"/> : <UserRound size={27}/>}</div>
        <div><span>WELCOME TO SONORA</span><h2 className="artist-welcome-name">{profile.artist_name || 'АРТИСТ SONORA'}{profile.is_verified && <span className="sonora-verified" title="Официально подтверждённый артист SonoraLab"><Music2 size={18}/> НОТКА</span>}</h2><p>Твой профиль в SonoraLab</p></div>
      </div>
      {message && <p className="artist-success"><Check size={16}/>{message}</p>}
      {error && <p className="admin-error" role="alert">{error}</p>}
      <div className="artist-workspace-layout sonora-artist-workspace">
        <aside className="artist-side-nav sonora-artist-sidebar">
          <button className={activeTab === 'releases' ? 'active' : ''} onClick={() => {setActiveTab('releases');setMoreOpen(false);}}><Disc3 size={17}/><span>Релизы</span></button>
          <button className={activeTab === 'albums' ? 'active' : ''} onClick={() => {setActiveTab('albums');setMoreOpen(false);}}><Album size={17}/><span>Альбомы</span></button>
          <button className={activeTab === 'profile' ? 'active' : ''} onClick={() => {setActiveTab('profile');setMoreOpen(false);}}><UserRoundPen size={17}/><span>Профиль</span></button>
          <div className="artist-more-wrap">
            <button className={'artist-more-button ' + (['overview','support','news','lyrics','stats','finance','notifications','discography','achievements','verification','smartlinks','playlists','calendar','distribution','karaoke'].includes(activeTab) ? 'active' : '')} onClick={() => setMoreOpen(v=>!v)} aria-label="Дополнительные разделы" aria-expanded={moreOpen}><MoreVertical size={19}/><span>Ещё</span></button>
            {moreOpen && <div className="artist-more-menu">
              <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => {setActiveTab('overview');setMoreOpen(false);}}><Sparkles size={16}/> Обзор кабинета</button>
              <button className={activeTab === 'smartlinks' ? 'active' : ''} onClick={() => {setActiveTab('smartlinks');setMoreOpen(false);}}><Link2 size={16}/> Смарт-ссылки</button>
              <button className={activeTab === 'playlists' ? 'active' : ''} onClick={() => {setActiveTab('playlists');setMoreOpen(false);}}><Library size={16}/> Плейлисты</button>
              <button className={activeTab === 'karaoke' ? 'active' : ''} onClick={() => {setActiveTab('karaoke');setMoreOpen(false);}}><AudioLines size={16}/> Караоке-студия</button>
              <button className={activeTab === 'calendar' ? 'active' : ''} onClick={() => {setActiveTab('calendar');setMoreOpen(false);}}><CalendarDays size={16}/> Календарь релизов</button>
              <button className={activeTab === 'lyrics' ? 'active' : ''} onClick={() => {setActiveTab('lyrics');setMoreOpen(false);}}><FileText size={16}/> Тексты песен</button>
              <button className={activeTab === 'stats' ? 'active' : ''} onClick={() => {setActiveTab('stats');setMoreOpen(false);}}><BarChart3 size={16}/> Статистика</button>
              <button className={activeTab === 'finance' ? 'active' : ''} onClick={() => {setActiveTab('finance');setMoreOpen(false);}}><Wallet size={16}/> Финансы</button>
              <button className={activeTab === 'distribution' ? 'active' : ''} onClick={() => {setActiveTab('distribution');setMoreOpen(false);}}><Radio size={16}/> Дистрибуция</button>
              <button className={activeTab === 'notifications' ? 'active' : ''} onClick={() => {setActiveTab('notifications');setMoreOpen(false);}}><Bell size={16}/> Уведомления</button>
              <button className={activeTab === 'discography' ? 'active' : ''} onClick={() => {setActiveTab('discography');setMoreOpen(false);}}><Library size={16}/> Дискография</button>
              <button className={activeTab === 'achievements' ? 'active' : ''} onClick={() => {setActiveTab('achievements');setMoreOpen(false);}}><Award size={16}/> Достижения</button>
              <button className={activeTab === 'sonoraid' ? 'active' : ''} onClick={() => {setActiveTab('sonoraid');setMoreOpen(false);}}><Music2 size={16}/> SONORA ID</button>
              <button className={activeTab === 'verification' ? 'active' : ''} onClick={() => {setActiveTab('verification');setMoreOpen(false);}}><Music2 size={16}/> Верификация</button>
              <button className={activeTab === 'support' ? 'active' : ''} onClick={() => {setActiveTab('support');setMoreOpen(false);}}><MessageCircle size={16}/> Поддержка</button>
              <button className={activeTab === 'news' ? 'active' : ''} onClick={() => {setActiveTab('news');setMoreOpen(false);}}><Newspaper size={16}/> Новости</button>
            </div>}
          </div>
        </aside>
        <div className="artist-tab-content sonora-artist-content">
          {activeTab === 'overview' && <ArtistOverview user={user} profile={profile} onNavigate={setActiveTab}/>}
          {activeTab === 'releases' && <ArtistReleases user={user} profile={profile}/>}
          {activeTab === 'albums' && <ArtistAlbums user={user} profile={profile}/>}
          {activeTab === 'stats' && <ArtistAnalytics user={user} section="stats"/>}
          {activeTab === 'finance' && <ArtistAnalytics user={user} section="finance"/>}
          {activeTab === 'distribution' && <ArtistDistribution user={user}/>}
          {['lyrics','notifications','discography','achievements'].includes(activeTab) && <ArtistExperience user={user} section={activeTab}/>}
          {activeTab === 'verification' && <ArtistVerification user={user} profile={profile} onRefreshProfile={() => loadProfile(user)}/>}
          {activeTab === 'profile' && <div className="artist-profile-panel">
        <div className="artist-section-title"><h2>МОЙ ПРОФИЛЬ</h2><span>01 / PROFILE</span></div>
        <form className="artist-profile-form" onSubmit={saveProfile}>
          <div className="artist-profile-fields">
            <label>Сценическое имя<input required value={profile.artist_name} onChange={e=>setProfile(p=>({...p,artist_name:e.target.value}))}/></label>
            <label>Ссылка на аватар<input type="url" value={profile.avatar_url || ''} onChange={e=>setProfile(p=>({...p,avatar_url:e.target.value}))} placeholder="https://..."/></label>
            <label>Страна<input value={profile.country || ''} onChange={e=>setProfile(p=>({...p,country:e.target.value}))} placeholder="Страна"/></label>
            <label>Жанр<input value={profile.genre || ''} onChange={e=>setProfile(p=>({...p,genre:e.target.value}))} placeholder="Твой жанр"/></label>
            <label>Ссылки на музыку<input value={profile.music_links || ''} onChange={e=>setProfile(p=>({...p,music_links:e.target.value}))} placeholder="Spotify, YouTube, SoundCloud"/></label>
            <label>Instagram<input type="url" value={profile.instagram_url || ''} onChange={e=>setProfile(p=>({...p,instagram_url:e.target.value}))} placeholder="https://instagram.com/..."/></label>
            <label>Spotify<input type="url" value={profile.spotify_url || ''} onChange={e=>setProfile(p=>({...p,spotify_url:e.target.value}))} placeholder="https://open.spotify.com/artist/..."/></label>
            <label>YouTube<input type="url" value={profile.youtube_url || ''} onChange={e=>setProfile(p=>({...p,youtube_url:e.target.value}))} placeholder="https://youtube.com/@..."/></label>
            <label className="profile-about">О себе<textarea rows="3" value={profile.about || ''} onChange={e=>setProfile(p=>({...p,about:e.target.value}))} placeholder="Расскажи о своём творчестве"/></label>
          </div>
          <button className="button button-dark submit-button" disabled={saving}>{saving ? 'Сохраняем...' : 'Сохранить профиль'} <ArrowUpRight size={16}/></button>
        </form>
          </div>}
          {activeTab === 'sonoraid' && <section className="sonora-id-panel">
            <div className="artist-section-title"><h2>SONORA ID</h2><span>OFFICIAL ARTIST PASS</span></div>
            <p className="sonora-id-intro">Твоя цифровая идентификация в SonoraLab. Данные карточки обновляются вместе с профилем артиста.</p>
            <article className="sonora-id-card">
              <div className="sonora-id-card-top"><span>SonoraLab</span><span>ARTIST IDENTITY</span></div>
              <div className="sonora-id-card-main">
                <div className="sonora-id-avatar">{profile.avatar_url ? <img src={profile.avatar_url} alt="Аватар артиста"/> : <UserRound size={34}/>}</div>
                <div className="sonora-id-identity"><span>OFFICIAL ARTIST</span><h3>{profile.artist_name || 'ARTIST NAME'}</h3>{profile.is_verified ? <b className="sonora-id-verified"><Music2 size={14}/> АРТИСТ С «НОТКОЙ»</b> : <b className="sonora-id-member">SONORA MEMBER</b>}</div>
              </div>
              <div className="sonora-id-meta"><div><span>COUNTRY</span><b>{profile.country || 'NOT SET'}</b></div><div><span>GENRE</span><b>{profile.genre || 'NOT SET'}</b></div><div><span>LABEL</span><b>SonoraLab</b></div></div>
              <div className="sonora-id-card-bottom"><span>YOUR SOUND. YOUR STORY.</span><span>SD / ARTIST</span></div>
            </article>
            <button className="button button-dark submit-button" onClick={() => setActiveTab('profile')}>Редактировать данные профиля <ArrowUpRight size={16}/></button>
          </section>}
          {activeTab === 'smartlinks' && <ArtistSmartLinks user={user} profile={profile}/>}
          {activeTab === 'playlists' && <ArtistPlaylists/>}
          {activeTab === 'karaoke' && <ArtistKaraoke user={user} profile={profile}/ >}
          {activeTab === 'calendar' && <ArtistCalendar user={user}/>}
          {activeTab === 'support' && <ArtistCommunity user={user} initialSection="support" key="support"/>}
          {activeTab === 'news' && <ArtistCommunity user={user} initialSection="news" key="news"/>}
        </div>
      </div>
      <button className="back-link" onClick={onHome}><ArrowLeft size={15}/> На главную</button>
    </main>;
  }

  return <main className="inner-page login-page">
    <div className="login-card">
      <div className="login-symbol"><AudioLines size={28}/></div>
      <div className="eyebrow"><span className="eyebrow-line"/> SonoraLab / ARTIST PORTAL</div>
      <h1>С ВОЗВРАЩЕНИЕМ.</h1>
      <p>Войди в кабинет с email из одобренной заявки и паролем, который выдал администратор SonoraLab.</p>
      <form onSubmit={submit}>
        <label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="artist@email.com"/></label>
        <label>Пароль<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Твой пароль" autoComplete="current-password"/></label>
        <button className="button button-dark submit-button" disabled={loading}>{loading ? 'Входим...' : 'Войти в кабинет'} <ArrowUpRight size={17}/></button>
      </form>
      {message && <p className="artist-success">{message}</p>}
      {error && <p className="admin-error" role="alert">{error}</p>}
      <button className="back-link" onClick={onAdmin}><ArrowLeft size={15}/> Вход администратора</button>
      <button className="back-link" onClick={onHome}><ArrowLeft size={15}/> Вернуться на сайт</button>
    </div>
  </main>;
}
