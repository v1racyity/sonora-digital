import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import ArtistCommunity from './ArtistCommunity.jsx';
import { ArrowLeft, ArrowUpRight, AudioLines, Check, LogOut, RefreshCw, UserRound, Disc3 } from 'lucide-react';

const emptyProfile = { artist_name: '', country: '', genre: '', music_links: '', about: '' };

export default function ArtistPortal({ onHome, onAdmin }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(emptyProfile);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadProfile = async (currentUser) => {
    const { data, error: profileError } = await supabase
      .from('artist_profiles')
      .select('artist_name,country,genre,music_links,about')
      .eq('user_id', currentUser.id)
      .maybeSingle();
    if (profileError) {
      setError('Не удалось загрузить профиль. Проверь настройки таблицы artist_profiles в Supabase.');
      return;
    }
    if (!data) {
      setError('Профиль не найден. Обратись в SONORA DIGITAL.');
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
      if (active && !session) setUser(null);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    if (mode === 'register') {
      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
      });
      if (authError) {
        setError(authError.message.includes('approved') || authError.message.includes('APPROVED')
          ? 'Заявка с этой почтой ещё не одобрена. Дождись решения администрации.'
          : authError.message);
      } else if (data.session && data.user) {
        setUser(data.user);
        await loadProfile(data.user);
        setMessage('Аккаунт создан. Добро пожаловать в SONORA DIGITAL!');
      } else {
        setMessage('Почти готово! Проверь почту и подтверди адрес, затем войди в кабинет.');
        setMode('login');
      }
    } else {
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
    }
    setLoading(false);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    const { error: saveError } = await supabase.from('artist_profiles').update({
      artist_name: profile.artist_name.trim(),
      country: profile.country.trim() || null,
      genre: profile.genre.trim() || null,
      music_links: profile.music_links.trim() || null,
      about: profile.about.trim() || null,
    }).eq('user_id', user.id);
    if (saveError) setError('Не удалось сохранить изменения. Попробуй ещё раз.');
    else setMessage('Профиль успешно обновлён.');
    setSaving(false);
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
    return <main className="inner-page artist-dashboard">
      <div className="artist-dashboard-head">
        <div>
          <div className="eyebrow"><span className="eyebrow-line"/> SONORA DIGITAL / ARTIST PORTAL</div>
          <h1>ТВОЙ <em>КАБИНЕТ.</em></h1>
          <p>{user.email}</p>
        </div>
        <button className="admin-logout" onClick={logout}><LogOut size={15}/> Выйти</button>
      </div>
      <div className="artist-welcome">
        <div className="artist-avatar"><UserRound size={27}/></div>
        <div><span>WELCOME TO SONORA</span><h2>{profile.artist_name || 'АРТИСТ SONORA'}</h2><p>Твой профиль в SONORA DIGITAL</p></div>
      </div>
      {message && <p className="artist-success"><Check size={16}/>{message}</p>}
      {error && <p className="admin-error" role="alert">{error}</p>}
      <div className="artist-grid">
        <form className="artist-profile-form" onSubmit={saveProfile}>
          <div className="artist-section-title"><h2>МОЙ ПРОФИЛЬ</h2><span>01 / PROFILE</span></div>
          <label>Сценическое имя<input required value={profile.artist_name} onChange={e=>setProfile(p=>({...p,artist_name:e.target.value}))}/></label>
          <label>Страна<input value={profile.country || ''} onChange={e=>setProfile(p=>({...p,country:e.target.value}))} placeholder="Страна"/></label>
          <label>Жанр<input value={profile.genre || ''} onChange={e=>setProfile(p=>({...p,genre:e.target.value}))} placeholder="Твой жанр"/></label>
          <label>Ссылки на музыку<input value={profile.music_links || ''} onChange={e=>setProfile(p=>({...p,music_links:e.target.value}))} placeholder="Spotify, YouTube, SoundCloud"/></label>
          <label>О себе<textarea rows="4" value={profile.about || ''} onChange={e=>setProfile(p=>({...p,about:e.target.value}))} placeholder="Расскажи о своём творчестве"/></label>
          <button className="button button-dark submit-button" disabled={saving}>{saving ? 'Сохраняем...' : 'Сохранить профиль'} <ArrowUpRight size={16}/></button>
        </form>
        <section className="artist-releases">
          <div className="artist-section-title"><h2>МОИ РЕЛИЗЫ</h2><span>02 / RELEASES</span></div>
          <div className="artist-empty-releases"><Disc3 size={25}/><h3>ПОКА НЕТ РЕЛИЗОВ</h3><p>Информация о релизах появится здесь после добавления каталога SONORA DIGITAL.</p></div>
          <div className="artist-account-note"><AudioLines size={17}/><span>Твой аккаунт SONORA DIGITAL активен.</span></div>
        </section>
      </div>
      <ArtistCommunity user={user}/>
      <button className="back-link" onClick={onHome}><ArrowLeft size={15}/> На главную</button>
    </main>;
  }

  return <main className="inner-page login-page">
    <div className="login-card">
      <div className="login-symbol"><AudioLines size={28}/></div>
      <div className="eyebrow"><span className="eyebrow-line"/> SONORA DIGITAL / ARTIST PORTAL</div>
      <h1>{mode === 'register' ? 'СТАНЬ ЧАСТЬЮ SONORA.' : 'С ВОЗВРАЩЕНИЕМ.'}</h1>
      <p>{mode === 'register' ? 'Создай кабинет после одобрения заявки лейблом.' : 'Войди в личный кабинет SONORA DIGITAL.'}</p>
      <div className="login-tabs">
        <button className={mode==='login'?'selected':''} onClick={()=>{setMode('login');setError('');setMessage('');}}>Войти</button>
        <button className={mode==='register'?'selected':''} onClick={()=>{setMode('register');setError('');setMessage('');}}>Создать аккаунт</button>
      </div>
      <form onSubmit={submit}>
        <label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="Почта из одобренной заявки"/></label>
        <label>Пароль<input type="password" required minLength="6" value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==='register'?'Минимум 6 символов':'Твой пароль'}/></label>
        <button className="button button-dark submit-button" disabled={loading}>{loading ? 'Подождите...' : mode==='register' ? 'Создать аккаунт' : 'Войти'} <ArrowUpRight size={17}/></button>
      </form>
      {message && <p className="artist-success">{message}</p>}
      {error && <p className="admin-error" role="alert">{error}</p>}
      <button className="back-link" onClick={onAdmin}><ArrowLeft size={15}/> Вход администратора</button>
      <button className="back-link" onClick={onHome}><ArrowLeft size={15}/> Вернуться на сайт</button>
    </div>
  </main>;
}
