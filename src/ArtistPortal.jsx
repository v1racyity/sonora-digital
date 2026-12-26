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
import ArtistGuide from './ArtistGuide.jsx';
import ArtistRules from './ArtistRules.jsx';
import './artist-knowledge.css';
import ArtistSmartLinks from './SmartLinks.jsx';
import { ArtistVerification } from './VerificationCenter.jsx';
import { ArrowLeft, ArrowUpRight, AudioLines, MessageCircle, Check, LogOut, UserRound, MoreVertical, Disc3, Album, UserRoundPen, MessageCircle, Newspaper, Music2, FileText, BarChart3, Bell, Award, Library, Link2, Wallet, CalendarDays, Radio, Sparkles, Menu, X, Plus, ChevronDown, Settings2, BookOpen, ShieldCheck } from 'lucide-react';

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openNavGroups, setOpenNavGroups] = useState({WORKSPACE:true,'ARTIST TOOLS':true,'MY SONORA':false});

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
    const navGroups = [
      { title: 'WORKSPACE', items: [
        ['overview','Главная',Sparkles],['releases','Мои релизы',Disc3],['albums','Альбомы',Album],['calendar','Календарь',CalendarDays]
      ]},
      { title: 'ARTIST TOOLS', items: [
        ['stats','Аналитика',BarChart3],['finance','Финансы',Wallet],['distribution','Дистрибуция',Radio],['smartlinks','Smart Links',Link2],['playlists','Плейлисты',Library],['karaoke','Караоке',AudioLines]
      ]},
      { title: 'MY SONORA', items: [
        ['profile','Профиль',UserRoundPen],['sonoraid','SONORA ID',Music2],['verification','Верификация',Award],['lyrics','Тексты песен',FileText],['notifications','Уведомления',Bell],['achievements','Достижения',Award],['support','Поддержка',MessageCircle],['guide','Инструкция по пользованию лейблом',BookOpen],['rules','Правила лейбла',ShieldCheck]
      ]}
    ];
    const titles = {overview:'Рабочий стол',releases:'Мои релизы',albums:'Альбомы',calendar:'Календарь релизов',stats:'Аналитика',finance:'Финансы',distribution:'Дистрибуция',smartlinks:'Smart Links',playlists:'Плейлисты',karaoke:'Караоке-студия',profile:'Мой профиль',sonoraid:'SONORA ID',verification:'Верификация',lyrics:'Тексты песен',notifications:'Уведомления',achievements:'Достижения',support:'Поддержка',guide:'Инструкция по пользованию лейблом',rules:'Правила лейбла'};
    return <main className={mobileMenuOpen ? 'sl-studio sl-menu-open' : 'sl-studio'}>
      <button className="sl-mobile-backdrop" aria-label="Закрыть меню" onClick={()=>setMobileMenuOpen(false)}/>
      <aside className="sl-rail sl-control-deck">
        <div className="sl-deck-head">
          <button className="sl-brand" onClick={onHome} aria-label="SonoraLab"><span className="sl-brand-mark"><AudioLines size={21}/></span><span>SONORA<small>CONTROL DECK</small></span></button>
          <span className="sl-deck-version">ARTIST SPACE <i/></span>
        </div>
        <div className="sl-deck-identity">
          <div className="sl-deck-avatar">{profile.avatar_url?<img src={profile.avatar_url} alt=""/>:<UserRound size={23}/>}</div>
          <div className="sl-deck-identity-copy"><b>{profile.artist_name||'Твой профиль'}</b><span>{profile.is_verified?'АРТИСТ С НОТКОЙ':'АРТИСТ SONORALAB'}</span></div>
          <button className="sl-deck-settings" onClick={()=>{setActiveTab('profile');setMobileMenuOpen(false)}} aria-label="Настройки профиля"><Settings2 size={17}/></button>
        </div>
        <button className="sl-deck-create" onClick={()=>{setActiveTab('releases');setMobileMenuOpen(false)}}><span className="sl-deck-create-icon"><Plus size={19}/></span><span><b>Создать релиз</b><small>Отправить новую музыку</small></span><ArrowUpRight size={17}/></button>
        <div className="sl-deck-nav-head"><span>НАВИГАЦИЯ</span><span>SL / 01</span></div>
        <nav className="sl-nav sl-deck-nav">
          {navGroups.map((group,index)=><section className={openNavGroups[group.title]?'sl-deck-group expanded':'sl-deck-group'} key={group.title}>
            <button className="sl-deck-group-toggle" onClick={()=>setOpenNavGroups(s=>({...s,[group.title]:!s[group.title]}))}>
              <span className="sl-deck-group-number">0{index+1}</span><span>{group.title==='WORKSPACE'?'МОЯ МУЗЫКА':group.title==='ARTIST TOOLS'?'ИНСТРУМЕНТЫ':'АККАУНТ'}</span><ChevronDown size={15}/>
            </button>
            {openNavGroups[group.title]&&<div className="sl-deck-tiles">
              {group.items.map(([key,label,Icon])=><button key={key} className={activeTab===key?'sl-deck-tile active':'sl-deck-tile'} onClick={()=>{setActiveTab(key);setMobileMenuOpen(false)}}><span className="sl-deck-tile-icon"><Icon size={18}/></span><span>{label}</span>{activeTab===key&&<i/>}</button>)}
            </div>}
          </section>)}
        </nav>
        <div className="sl-deck-bottom">
          <button className="sl-deck-support" onClick={()=>{setActiveTab('support');setMobileMenuOpen(false)}}><span><MessageCircle size={17}/></span><span><b>Центр поддержки</b><small>Мы готовы помочь</small></span><ArrowUpRight size={15}/></button>
          <button className="sl-logout" onClick={logout}><LogOut size={17}/> Выйти из аккаунта</button>
        </div>
      </aside>
      <section className="sl-main">
        <header className="sl-topbar"><button className="sl-mobile-menu-toggle" onClick={()=>setMobileMenuOpen(v=>!v)} aria-label={mobileMenuOpen?'Закрыть меню':'Открыть меню'}>{mobileMenuOpen?<X size={20}/>:<Menu size={20}/>}</button><div><span className="sl-live-dot"/> ARTIST WORKSPACE <span className="sl-top-divider">/</span> SONORALAB</div><div className="sl-top-actions"><button onClick={()=>setActiveTab('notifications')} aria-label="Уведомления"><Bell size={18}/></button><button className="sl-user-chip" onClick={()=>setActiveTab('profile')}><span className="sl-mini-avatar">{profile.avatar_url?<img src={profile.avatar_url} alt=""/>:<UserRound size={16}/>}</span><span>{profile.artist_name||'Артист'}</span><ArrowUpRight size={14}/></button><button className="sl-top-logout" onClick={logout} title="Выйти из аккаунта" aria-label="Выйти из аккаунта"><LogOut size={17}/><span>Выйти</span></button></div></header>
        <div className="sl-content">
          <div className="sl-page-heading"><div><span className="sl-overline">SONORALAB / ARTIST PORTAL</span><h1>{titles[activeTab]||'Кабинет артиста'}</h1><p>{activeTab==='overview'?'Управляй музыкой, релизами и своим присутствием в SonoraLab.':user.email}</p></div><div className="sl-heading-meta"><span>ACCOUNT STATUS</span><b><i/> ACTIVE ARTIST</b></div></div>
          <section className="sl-profile-strip"><div className="sl-profile-avatar">{profile.avatar_url?<img src={profile.avatar_url} alt="Аватар артиста"/>:<UserRound size={31}/>}</div><div className="sl-profile-copy"><span>WELCOME TO YOUR ARTIST SPACE</span><h2>{profile.artist_name||'АРТИСТ SONORA'} {profile.is_verified&&<em><Music2 size={14}/> НОТКА</em>}</h2><p>{profile.genre||'Independent artist'}{profile.country?' · '+profile.country:''}</p></div><div className="sl-profile-actions"><button onClick={()=>setActiveTab('profile')}>Настроить профиль <ArrowUpRight size={15}/></button></div></section>
          {message&&<p className="artist-success"><Check size={16}/>{message}</p>}
          {error&&<p className="admin-error" role="alert">{error}</p>}
          <div className="sl-section-bar"><div><span>YOUR WORKSPACE</span><h2>{titles[activeTab]||'Раздел'}</h2></div><span className="sl-section-index">SL / {String(Object.keys(titles).indexOf(activeTab)+1).padStart(2,'0')}</span></div>
          <div className="sl-panel">
            {activeTab==='overview'&&<ArtistOverview user={user} profile={profile} onNavigate={setActiveTab}/>}
            {activeTab==='releases'&&<ArtistReleases user={user} profile={profile}/>}
            {activeTab==='albums'&&<ArtistAlbums user={user} profile={profile}/>}
            {activeTab==='stats'&&<ArtistAnalytics user={user} section="stats"/>}
            {activeTab==='finance'&&<ArtistAnalytics user={user} section="finance"/>}
            {activeTab==='distribution'&&<ArtistDistribution user={user}/>}
            {['lyrics','notifications','discography','achievements'].includes(activeTab)&&<ArtistExperience user={user} section={activeTab}/>}
            {activeTab==='verification'&&<ArtistVerification user={user} profile={profile} onRefreshProfile={()=>loadProfile(user)}/>}
            {activeTab==='profile'&&<div className="artist-profile-panel"><div className="artist-section-title"><h2>МОЙ ПРОФИЛЬ</h2><span>01 / PROFILE</span></div><form className="artist-profile-form" onSubmit={saveProfile}><div className="artist-profile-fields">
              <label>Сценическое имя<input required value={profile.artist_name} onChange={e=>setProfile(p=>({...p,artist_name:e.target.value}))}/></label>
              <label>Ссылка на аватар<input type="url" value={profile.avatar_url||''} onChange={e=>setProfile(p=>({...p,avatar_url:e.target.value}))} placeholder="https://..."/></label>
              <label>Страна<input value={profile.country||''} onChange={e=>setProfile(p=>({...p,country:e.target.value}))} placeholder="Страна"/></label>
              <label>Жанр<input value={profile.genre||''} onChange={e=>setProfile(p=>({...p,genre:e.target.value}))} placeholder="Твой жанр"/></label>
              <label>Ссылки на музыку<input value={profile.music_links||''} onChange={e=>setProfile(p=>({...p,music_links:e.target.value}))} placeholder="Spotify, YouTube, SoundCloud"/></label>
              <label>Instagram<input type="url" value={profile.instagram_url||''} onChange={e=>setProfile(p=>({...p,instagram_url:e.target.value}))} placeholder="https://instagram.com/..."/></label>
              <label>Spotify<input type="url" value={profile.spotify_url||''} onChange={e=>setProfile(p=>({...p,spotify_url:e.target.value}))} placeholder="https://open.spotify.com/artist/..."/></label>
              <label>YouTube<input type="url" value={profile.youtube_url||''} onChange={e=>setProfile(p=>({...p,youtube_url:e.target.value}))} placeholder="https://youtube.com/@..."/></label>
              <label className="profile-about">О себе<textarea rows="3" value={profile.about||''} onChange={e=>setProfile(p=>({...p,about:e.target.value}))} placeholder="Расскажи о своём творчестве"/></label>
            </div><button className="button button-dark submit-button" disabled={saving}>{saving?'Сохраняем...':'Сохранить профиль'} <ArrowUpRight size={16}/></button></form></div>}
            {activeTab==='sonoraid'&&<section className="sonora-id-panel"><div className="artist-section-title"><h2>SONORA ID</h2><span>OFFICIAL ARTIST PASS</span></div><p className="sonora-id-intro">Твоя цифровая идентификация в SonoraLab. Данные карточки обновляются вместе с профилем артиста.</p><article className="sonora-id-card"><div className="sonora-id-card-top"><span>SonoraLab</span><span>ARTIST IDENTITY</span></div><div className="sonora-id-card-main"><div className="sonora-id-avatar">{profile.avatar_url?<img src={profile.avatar_url} alt="Аватар артиста"/>:<UserRound size={34}/>}</div><div className="sonora-id-identity"><span>OFFICIAL ARTIST</span><h3>{profile.artist_name||'ARTIST NAME'}</h3>{profile.is_verified?<b className="sonora-id-verified"><Music2 size={14}/> АРТИСТ С «НОТКОЙ»</b>:<b className="sonora-id-member">SONORA MEMBER</b>}</div></div><div className="sonora-id-meta"><div><span>COUNTRY</span><b>{profile.country||'NOT SET'}</b></div><div><span>GENRE</span><b>{profile.genre||'NOT SET'}</b></div><div><span>LABEL</span><b>SonoraLab</b></div></div><div className="sonora-id-card-bottom"><span>YOUR SOUND. YOUR STORY.</span><span>SD / ARTIST</span></div></article><button className="button button-dark submit-button" onClick={()=>setActiveTab('profile')}>Редактировать данные профиля <ArrowUpRight size={16}/></button></section>}
            {activeTab==='smartlinks'&&<ArtistSmartLinks user={user} profile={profile}/>}
            {activeTab==='playlists'&&<ArtistPlaylists/>}
            {activeTab==='karaoke'&&<ArtistKaraoke user={user} profile={profile}/>}
            {activeTab==='calendar'&&<ArtistCalendar user={user}/>}
            {activeTab==='support'&&<ArtistCommunity user={user} initialSection="support" key="support"/>}
            {activeTab==='guide'&&<ArtistGuide/>}
            {activeTab==='rules'&&<ArtistRules/>}
          </div>
          <footer className="sl-footer"><span>SONORALAB ARTIST STUDIO</span><span>YOUR SOUND. YOUR STORY. © 2026</span></footer>
        </div>
      </section>
    </main>;
  }

  return <main className="inner-page login-page sonora-auth-page">
    <section className="sonora-auth-card">
      <div className="sonora-auth-brand">
        <span className="sonora-auth-mark"><AudioLines size={27}/></span>
        <span>SONORA<span>LAB</span></span>
      </div>
      <div className="sonora-auth-eyebrow"><i/> ARTIST PORTAL <b>·</b> YOUR MUSIC SPACE</div>
      <h1>ТВОЙ ЗВУК.<br/><em>ТВОЁ ПРОСТРАНСТВО.</em></h1>
      <p className="sonora-auth-description">Войди в личный кабинет SonoraLab, чтобы управлять релизами и быть на связи с командой.</p>
      <form className="sonora-auth-form" onSubmit={submit}>
        <label><span>EMAIL / ЛОГИН</span><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="artist@email.com" autoComplete="username"/></label>
        <label><span>ПАРОЛЬ</span><input type="password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Твой пароль" autoComplete="current-password"/></label>
        <button className="sonora-auth-submit" disabled={loading}>{loading ? 'Входим…' : 'Войти в кабинет'} <ArrowUpRight size={18}/></button>
      </form>
      {message && <p className="artist-success">{message}</p>}
      {error && <p className="admin-error" role="alert">{error}</p>}
      <div className="sonora-auth-divider"><span>ЕЩЁ НЕ С НАМИ?</span></div>
      <button className="sonora-auth-apply" onClick={()=>{window.location.href='?page=apply';}}>Подать заявку на вступление в лейбл <ArrowUpRight size={17}/></button>
      <a className="sonora-auth-check" href="mailto:labsonoradigital@gmail.com?subject=Проверка%20статуса%20заявки"><MessageCircle size={18}/> Проверить заявку</a>
      <div className="sonora-auth-bottom"><button onClick={onAdmin}>Вход администратора</button><button onClick={onHome}>На главную</button></div>
      <span className="sonora-auth-foot">SONORALAB — INDEPENDENT MUSIC ECOSYSTEM</span>
    </section>
  </main>;
}
