import { useState } from 'react';
import AdminPanel from './AdminPanel.jsx';
import ArtistPortal from './ArtistPortal.jsx';
import { PublicSmartLink } from './SmartLinks.jsx';
import HomePage from './HomePage.jsx';
import { supabase } from './supabase.js';
import {
  ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, AudioLines,
  Check, ChevronDown, Disc3, Globe2, Headphones, Instagram, LockKeyhole,
  Menu, Music2, Radio, Send, ShieldCheck, Sparkles, X
} from 'lucide-react';

const initialForm = { artist: '', email: '', country: '', city: '', links: '', about: '', genre: '', music_experience: '', audience_and_platforms: '', collaboration_goals: '' };

function Brand({ onClick }) {
  return <button className="brand" onClick={onClick} aria-label="SonoraLab — главная">
    <span className="brand-mark"><AudioLines size={20} strokeWidth={2.1}/></span>
    <span className="brand-word">Sonora<span>LAB</span></span>
  </button>;
}

function App() {
  const [page, setPage] = useState(() => new URLSearchParams(window.location.search).get('page') || 'home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [form, setForm] = useState(initialForm);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [loginMode, setLoginMode] = useState('artist');
  const [showPassword, setShowPassword] = useState(false);
  const smartSlug = new URLSearchParams(window.location.search).get('smart');

  const go = (next) => {
    setPage(next);
    setMenuOpen(false);
    setSent(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const update = (key, value) => setForm((old) => ({ ...old, [key]: value }));
  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError('');
    const { error } = await supabase.from('artist_applications').insert({
      artist_name: form.artist.trim(),
      email: form.email.trim(),
      country: form.country.trim() || null,
      city: form.city.trim() || null,
      genre: form.genre,
      music_links: form.links.trim(),
      about: form.about.trim(),
      music_experience: form.music_experience.trim(),
      audience_and_platforms: form.audience_and_platforms.trim(),
      collaboration_goals: form.collaboration_goals.trim()
    });
    setSubmitting(false);
    if (error) {
      setSubmitError('Не удалось отправить заявку. Попробуй ещё раз немного позже.');
      return;
    }
    setSent(true);
  };

  if (smartSlug) return <PublicSmartLink slug={smartSlug}/>;

  return <div className="app-shell">
    <div className="announcement"><span className="announcement-dot"/> ОТКРЫТ ПРИЁМ ЗАЯВОК <span className="announcement-line"/></div>
    <header className="header">
      <div className="header-inner">
        <Brand onClick={() => go('home')} />
        <nav className={menuOpen ? 'nav nav-open' : 'nav'}>
          <button onClick={() => go('home')} className={page === 'home' ? 'nav-link active' : 'nav-link'}>Главная</button>
          <a href="#about" onClick={(e) => { e.preventDefault(); go('home'); setTimeout(() => document.getElementById('about')?.scrollIntoView({behavior:'smooth'}), 50); }} className="nav-link">О лейбле</a>
          <button onClick={() => go('partners')} className={page === 'partners' ? 'nav-link active' : 'nav-link'}>Партнёры</button>
          <button onClick={() => go('apply')} className={page === 'apply' ? 'nav-link active' : 'nav-link'}>Артистам</button>
          <button onClick={() => { setMenuOpen(false); document.getElementById('faq')?.scrollIntoView({behavior:'smooth'}); }} className="nav-link">Вопросы</button>
          <button onClick={() => go('contact')} className="nav-link">Контакты</button>
          <button onClick={() => { setMenuOpen(false); document.getElementById('functions')?.scrollIntoView({behavior:'smooth'}); }} className="nav-link">Функции</button>
          <button onClick={() => { setMenuOpen(false); document.getElementById('news')?.scrollIntoView({behavior:'smooth'}); }} className="nav-link">Новости</button>
        </nav>
        {!["login", "admin"].includes(page) && <div className="header-actions">
          <button className="login-link" onClick={() => go('login')}>Войти <ArrowUpRight size={15}/></button>
          <button className="header-cta" onClick={() => go('apply')}>Подать заявку <ArrowUpRight size={16}/></button>
        </div>}
        <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Открыть меню">{menuOpen ? <X/> : <Menu/>}</button>
      </div>
    </header>

    {page === 'home' && <HomePage go={go} />}

    {page === 'apply' && <main className="inner-page">
      <div className="page-heading"><div className="eyebrow"><span className="eyebrow-line"/> SonoraLab / ARTIST APPLICATION</div><h1>ДАВАЙ<br/><em>ЗНАКОМИТЬСЯ.</em></h1><p>Заполни небольшую анкету — мы внимательно изучим твою музыку и свяжемся с тобой.</p></div>
      <div className="form-layout"><aside className="form-aside"><span className="aside-number">SONORALAB / ARTIST INTAKE</span><h3>ТВОЯ МУЗЫКА<br/>МОЖЕТ ЗВУЧАТЬ<br/>ШИРЕ.</h3><p>Мы ищем артистов с собственным звучанием, ясным творческим направлением и желанием развиваться. Расскажи нам, над чем ты работаешь.</p><div className="application-checklist"><span>01 <b>Твой артистический профиль</b></span><span>02 <b>Ссылки на музыку</b></span><span>03 <b>Твои планы и цели</b></span></div><div className="form-aside-note"><LockKeyhole size={16}/> Твои данные используются только для рассмотрения заявки.</div></aside>
      {sent ? <div className="success-panel"><div className="success-icon"><Check size={30}/></div><span className="eyebrow">APPLICATION RECEIVED</span><h2>СПАСИБО<br/><em>ЗА ДОВЕРИЕ.</em></h2><p>Твоя заявка успешно отправлена и сохранена. Команда SonoraLab рассмотрит её и свяжется с тобой по указанной почте.</p><button className="button button-dark" onClick={() => go('home')}>На главную <ArrowRight size={17}/></button></div> :
      <form className="application-form" onSubmit={submit}>
        <div className="form-title"><span>ЗАЯВКА В SONORALAB</span><span>ОБЫЧНО 3–5 МИНУТ</span></div>
        <p className="application-intro">Расскажи о своём проекте и покажи музыку. Чем полнее анкета, тем точнее мы сможем оценить потенциал сотрудничества.</p>
        <label>Сценическое имя<input required value={form.artist} onChange={e=>update('artist',e.target.value)} placeholder="Например, draxity"/></label>
        <div className="form-row"><label>Email для связи<input required type="email" value={form.email} onChange={e=>update('email',e.target.value)} placeholder="you@email.com"/></label><label>Страна<input required value={form.country} onChange={e=>update('country',e.target.value)} placeholder="Например, Россия"/></label></div>
        <label>Город<input required value={form.city} onChange={e=>update('city',e.target.value)} placeholder="В каком городе ты находишься?"/></label>
        <label>Основной жанр<select required value={form.genre} onChange={e=>update('genre',e.target.value)}><option value="">Выбери направление</option><option>Pop</option><option>Hip-Hop / Rap</option><option>Electronic</option><option>Indie / Alternative</option><option>Rock</option><option>R&B / Soul</option><option>Другое</option></select></label>
        <label>Ссылки на музыку<input required value={form.links} onChange={e=>update('links',e.target.value)} placeholder="Ссылки на 1–3 лучших трека или релиза"/></label>
        <label>Расскажи о себе<textarea required rows="4" value={form.about} onChange={e=>update('about',e.target.value)} placeholder="Кто ты как артист? Как звучит твой проект?"/></label>
        <label>Музыкальный опыт<textarea required rows="3" value={form.music_experience} onChange={e=>update('music_experience',e.target.value)} placeholder="Как давно занимаешься музыкой? Выпускал(а) ли официальные релизы? Был ли опыт сотрудничества с лейблами?"/></label>
        <label>Аудитория и музыкальные площадки<textarea required rows="3" value={form.audience_and_platforms} onChange={e=>update('audience_and_platforms',e.target.value)} placeholder="Укажи ссылки на соцсети и профили на Spotify, Apple Music, YouTube и других площадках. По возможности добавь количество подписчиков и слушателей."/></label>
        <label>Цели сотрудничества<textarea required rows="3" value={form.collaboration_goals} onChange={e=>update('collaboration_goals',e.target.value)} placeholder="Почему хочешь работать с SonoraLab? Какие цели ставишь на ближайшие 6–12 месяцев?"/></label>
        <label className="consent"><input required type="checkbox"/> <span>Я согласен(на) на обработку данных для рассмотрения заявки.</span></label>
        <button className="button button-dark submit-button" type="submit" disabled={submitting}>{submitting ? "Отправляем..." : "Отправить заявку"} <ArrowUpRight size={17}/></button>
        {submitError && <p className="form-disclaimer" role="alert">{submitError}</p>}
      </form>}
      </div>
    </main>}

    {page === 'admin' && <AdminPanel onHome={() => go('home')} />}

    {page === 'login' && <ArtistPortal onHome={() => go('home')} onAdmin={() => go('admin')} />}

    {page === 'partners' && <main className="inner-page partners-page">
      <div className="page-heading">
        <div className="eyebrow"><span className="eyebrow-line"/> SonoraLab / PARTNERS</div>
        <h1>СИЛЬНЫЙ ЗВУК.<br/><em>НАДЁЖНЫЕ СВЯЗИ.</em></h1>
        <p>Мы развиваем сеть музыкальных дистрибьюторов и платформенных партнёров, которые помогают SonoraLab и нашим артистам расти.</p>
      </div>
      <section className="partners-intro">
        <span className="partners-kicker">OUR DISTRIBUTION PARTNERS</span>
        <h2>ВМЕСТЕ <em>РАЗВИВАЕМ</em><br/>НЕЗАВИСИМУЮ МУЗЫКУ.</h2>
        <p>Знакомьтесь с компаниями и музыкальными платформами, с которыми SonoraLab развивает профессиональные связи.</p>
      </section>
      <div className="partners-status">
        <div className="partners-status-mark"><Globe2 size={23}/></div>
        <div><span>ПАРТНЁРСКАЯ СЕТЬ SONORALAB</span><h3>НАШИ ДИСТРИБУЦИОННЫЕ ПАРТНЁРЫ</h3><p>Партнёры помогают организовывать цифровой выпуск музыки артистов SonoraLab на стриминговых площадках.</p></div>
      </div>
      <div className="partners-list">
        <article className="partner-card">
          <div className="partner-card-index">01 / DIGITAL DISTRIBUTION</div>
          <div className="partner-card-main"><div className="partner-brand freshtunes-brand">Fresh<span>Tunes</span></div><p>Сервис цифровой музыкальной дистрибуции для независимых артистов и лейблов.</p><a href="https://freshtunes.com/" target="_blank" rel="noreferrer">Официальный сайт <ArrowUpRight size={16}/></a></div>
        </article>
        <article className="partner-card">
          <div className="partner-card-index">02 / DIGITAL DISTRIBUTION</div>
          <div className="partner-card-main"><div className="partner-brand reboot-brand">РЕБУТ</div><p>Независимый сервис музыкальной дистрибуции для артистов.</p><a href="https://rebootdistribution.ru/" target="_blank" rel="noreferrer">Официальный сайт <ArrowUpRight size={16}/></a></div>
        </article>
        <article className="partner-card">
          <div className="partner-card-index">03 / PLATFORM PARTNER</div>
          <div className="partner-card-main"><div className="partner-brand aetherlab-brand">AetherLab</div><p>Музыкальная платформа, на которой SonoraLab получил роль лейбла. Партнёрство открывает возможности для профессионального взаимодействия и развития музыкальных проектов.</p></div>
        </article>
      </div>
      <div className="partners-cta"><div><span>LET'S WORK TOGETHER</span><h2>ОТКРЫТЫ К ДИАЛОГУ.</h2><p>Представляете музыкальный сервис или дистрибьютора? Свяжитесь с нами, чтобы обсудить сотрудничество.</p></div><button className="button button-dark" onClick={()=>go('contact')}>Связаться с нами <ArrowUpRight size={17}/></button></div>
      <button className="back-link" onClick={() => go('home')}><ArrowLeft size={15}/> На главную</button>
    </main>}

    {page === 'contact' && <main className="inner-page contact-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line"/> SonoraLab / CONTACT</div><h1>БУДЕМ<br/><em>НА СВЯЗИ.</em></h1><p>По вопросам сотрудничества и другим обращениям.</p></div><div className="contact-card"><div><span>GENERAL INQUIRIES</span><h2>EMAIL ДЛЯ СВЯЗИ СКОРО</h2><p>Почта будет активирована после подключения домена.</p></div><button className="round-link" onClick={()=>go('apply')}><ArrowUpRight/></button></div><button className="back-link" onClick={()=>go('home')}><ArrowLeft size={15}/> На главную</button></main>}

    <footer className="footer"><div className="footer-main"><div className="footer-brand-column"><Brand onClick={()=>go('home')}/><p>Независимый музыкальный лейбл.<br/>Помогаем твоему звуку находить слушателей.</p><span className="footer-motto">INDEPENDENT BY NATURE.</span></div><div className="footer-links"><span>МЕНЮ</span><button onClick={()=>go('home')}>Главная</button><button onClick={()=>go('partners')}>Партнёры</button><button onClick={()=>go('apply')}>Артистам</button><button onClick={()=>go('contact')}>Контакты</button></div><div className="footer-links"><span>ПЛАТФОРМА</span><button onClick={()=>go('login')}>Кабинет артиста</button><button onClick={()=>{go('home');setTimeout(()=>document.getElementById('news')?.scrollIntoView({behavior:'smooth'}),50);}}>Новости</button><button onClick={()=>{go('home');setTimeout(()=>document.getElementById('faq')?.scrollIntoView({behavior:'smooth'}),50);}}>FAQ</button><button onClick={()=>{go('home');setTimeout(()=>document.getElementById('smart-links')?.scrollIntoView({behavior:'smooth'}),50);}}>Смарт-ссылки</button></div><div className="footer-social"><span>FOLLOW THE SOUND</span><a href="https://t.me/SonoraDigitalmusic" target="_blank" rel="noreferrer" aria-label="Telegram SonoraLab"><Send size={18}/></a></div></div><div className="footer-bottom"><span>© 2026 SonoraLab. ALL RIGHTS RESERVED.</span><span>СОЗДАНО ДЛЯ МУЗЫКИ.</span><button onClick={()=>go('home')}>НАВЕРХ ↑</button></div></footer>
  </div>;
}

export default App;