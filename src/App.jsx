import { useEffect, useState } from 'react';
import AdminPanel from './AdminPanel.jsx';
import ArtistPortal from './ArtistPortal.jsx';
import { PublicSmartLink } from './SmartLinks.jsx';
import HomePage from './HomePage.jsx';
import ApplyPage from './ApplyPage.jsx';
import { supabase } from './supabase.js';
import {
  ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, AudioLines,
  Check, ChevronDown, Disc3, Globe2, Headphones, Instagram, LockKeyhole,
  Menu, Music2, Radio, Send, ShieldCheck, Sparkles, X
} from 'lucide-react';

const APPLICATIONS_CLOSED = false;

const initialForm = { artist: '', email: '', country: '', city: '', links: '', about: '', genre: '', music_experience: '', audience_and_platforms: '', collaboration_goals: '', rights_confirmation: '' };

function Brand({ onClick }) {
  return <button className="brand" onClick={onClick} aria-label="SonoraLab — главная">
    <span className="brand-mark"><AudioLines size={20} strokeWidth={2.1}/></span>
    <span className="brand-word">Sonora<span>LAB</span></span>
  </button>;
}

function App() {
  const [page, setPage] = useState(() => new URLSearchParams(window.location.search).get('page') || 'home');
  const [showIntro, setShowIntro] = useState(() => (new URLSearchParams(window.location.search).get('page') || 'home') === 'home');
  useEffect(() => {
    if (!showIntro) return undefined;
    const timer = window.setTimeout(() => setShowIntro(false), 2300);
    return () => window.clearTimeout(timer);
  }, [showIntro]);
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
      collaboration_goals: [form.collaboration_goals.trim(), form.rights_confirmation].filter(Boolean).join('\n\n')
    });
    setSubmitting(false);
    if (error) {
      setSubmitError('Не удалось отправить заявку. Попробуй ещё раз немного позже.');
      return;
    }
    setSent(true);
  };

  if (smartSlug) return <PublicSmartLink slug={smartSlug}/>;

  return <div className={page === "login" ? "app-shell auth-shell" : page === "home" ? "app-shell sonora-reference-theme" : "app-shell"}>
    {showIntro && page === 'home' && <div className="sonora-intro" role="status" aria-label="SonoraLab">
      <div className="sonora-intro-lockup">
        <span className="sonora-intro-mark"><AudioLines size={34} strokeWidth={1.8}/></span>
        <span className="sonora-intro-word">Sonora<span>LAB</span></span>
      </div>
    </div>}
    <div className="announcement"><span className="announcement-dot"/> ПРИЁМ ЗАЯВОК ОТКРЫТ <span className="announcement-line"/></div>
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

    {page === 'apply' && <ApplyPage form={form} update={update} sent={sent} submit={submit} submitting={submitting} submitError={submitError} go={go} applicationsClosed={APPLICATIONS_CLOSED} />}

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

    {page === 'contact' && <main className="inner-page contact-page"><div className="page-heading"><div className="eyebrow"><span className="eyebrow-line"/> SonoraLab / CONTACT</div><h1>БУДЕМ<br/><em>НА СВЯЗИ.</em></h1><p>Открыты к новым артистам, музыкальным проектам и партнёрствам. Напишите нам — обсудим вашу идею.</p></div><div className="contact-card sonora-contact-card"><div className="contact-card-copy"><span>OFFICIAL CONTACT / SONORALAB</span><h2>ОДИН АДРЕС.<br/><em>НОВЫЕ ВОЗМОЖНОСТИ.</em></h2><p>Используйте нашу почту для деловых предложений, вопросов о сотрудничестве и подачи заявки в лейбл.</p><a className="contact-email" href="mailto:labsonoradigital@gmail.com">labsonoradigital@gmail.com <ArrowUpRight size={17}/></a></div><div className="contact-actions"><a className="contact-action" href="mailto:labsonoradigital@gmail.com?subject=Сотрудничество%20с%20SonoraLab"><span>01 / СОТРУДНИЧЕСТВО</span><strong>Предложить партнёрство или проект</strong><ArrowUpRight size={18}/></a><a className="contact-action" href="mailto:labsonoradigital@gmail.com?subject=Заявка%20в%20SonoraLab"><span>02 / ПОДАЧА ЗАЯВКИ</span><strong>Отправить заявку в SonoraLab</strong><ArrowUpRight size={18}/></a></div></div><button className="back-link" onClick={()=>go('home')}><ArrowLeft size={15}/> На главную</button></main>}

    <footer className="footer"><div className="footer-main"><div className="footer-brand-column"><Brand onClick={()=>go('home')}/><p>Независимый музыкальный лейбл.<br/>Помогаем твоему звуку находить слушателей.</p><span className="footer-motto">INDEPENDENT BY NATURE.</span></div><div className="footer-links"><span>МЕНЮ</span><button onClick={()=>go('home')}>Главная</button><button onClick={()=>go('partners')}>Партнёры</button><button onClick={()=>go('apply')}>Артистам</button><button onClick={()=>go('contact')}>Контакты</button></div><div className="footer-links"><span>ПЛАТФОРМА</span><button onClick={()=>go('login')}>Кабинет артиста</button><button onClick={()=>{go('home');setTimeout(()=>document.getElementById('news')?.scrollIntoView({behavior:'smooth'}),50);}}>Новости</button><button onClick={()=>{go('home');setTimeout(()=>document.getElementById('faq')?.scrollIntoView({behavior:'smooth'}),50);}}>FAQ</button><button onClick={()=>{go('home');setTimeout(()=>document.getElementById('smart-links')?.scrollIntoView({behavior:'smooth'}),50);}}>Смарт-ссылки</button></div><div className="footer-social"><span>FOLLOW THE SOUND</span><a href="https://t.me/SonoraDigitalmusic" target="_blank" rel="noreferrer" aria-label="Telegram SonoraLab"><Send size={18}/></a></div></div><div className="footer-bottom"><span>© 2026 SonoraLab. ALL RIGHTS RESERVED.</span><span>СОЗДАНО ДЛЯ МУЗЫКИ.</span><button onClick={()=>go('home')}>НАВЕРХ ↑</button></div></footer>
  </div>;
}

export default App;