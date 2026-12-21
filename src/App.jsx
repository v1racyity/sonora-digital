import { useState } from 'react';
import AdminPanel from './AdminPanel.jsx';
import ArtistPortal from './ArtistPortal.jsx';
import { PublicSmartLink } from './SmartLinks.jsx';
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

    {page === 'home' && <main>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line"/> INDEPENDENT MUSIC LABEL · EST. 2026</div>
          <h1>ТВОЙ ЗВУК.<br/><em>ТВОЯ</em> ИСТОРИЯ.</h1>
          <p className="hero-text">Мы объединяем артистов, которые создают музыку со своим характером. Помогаем ей звучать громче — без компромиссов.</p>
          <div className="hero-buttons">
            <button className="button button-dark" onClick={() => go('apply')}>Стать частью SONORA <ArrowUpRight size={17}/></button>
            <a className="text-link" href="#about" onClick={(e) => {e.preventDefault();document.getElementById('about')?.scrollIntoView({behavior:'smooth'});}}>Узнать о лейбле <ArrowDownRight size={17}/></a>
          </div>
          <div className="hero-note"><span className="note-icon"><Disc3 size={18}/></span><span>Открыты к новым именам<br/><b>и свежему звучанию</b></span></div>
        </div>
        <div className="hero-art">
          <div className="art-grain"/>
          <div className="art-top"><span>SD / 001</span><span>SONORA RECORDS</span></div>
          <div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/>
          <div className="art-disc"><div className="disc-center"><AudioLines size={38}/><small>SONORA<br/>LAB</small></div></div>
          <div className="art-vertical">SOUND IS A LANGUAGE</div>
          <div className="art-bottom"><span>INDEPENDENT<br/>BY NATURE</span><span>2026 — ∞</span></div>
        </div>
        <div className="hero-index"><span>01</span><span className="index-rule"/><span>03</span></div>
      </section>

      <section className="ticker"><div className="ticker-track"><span>INDEPENDENT SOUND</span><i>✳</i><span>CREATIVE FREEDOM</span><i>✳</i><span>GLOBAL REACH</span><i>✳</i><span>INDEPENDENT SOUND</span><i>✳</i><span>CREATIVE FREEDOM</span><i>✳</i></div></section>

      <section className="year-recap section-pad" id="year-recap">
        <div className="year-recap-top">
          <div><span className="eyebrow"><span className="eyebrow-line"/> SonoraLab / 2026 IN REVIEW</span><h2>НАШ <em>2026.</em></h2></div>
          <span className="year-recap-stamp">THE FIRST CHAPTER<br/>2026 — 2027</span>
        </div>
        <p className="year-recap-intro">Год, в котором SonoraLab превратилась из идеи в музыкальную платформу для артистов. Это только начало нашей истории.</p>
        <div className="year-recap-stats">
          <article className="year-recap-stat year-recap-main-stat"><span>ДОСТАВЛЕНО НА ПЛОЩАДКИ</span><strong>07</strong><small>РЕЛИЗОВ SonoraLab</small></article>
          <article className="year-recap-stat"><span>2026</span><strong>01</strong><small>ГЛАВА ИСТОРИИ ЛЕЙБЛА</small></article>
          <article className="year-recap-stat"><span>ДАЛЬШЕ — БОЛЬШЕ</span><strong>∞</strong><small>МУЗЫКА, ИДЕИ И НОВЫЕ ИМЕНА</small></article>
        </div>
        <div className="year-recap-bottom"><span>THANK YOU FOR BEING PART OF THE STORY.</span><span>SonoraLab · THE FIRST CHAPTER ✦</span></div>
      </section>

      <section className="sonora-awards section-pad" id="awards">
        <div className="sonora-awards-head">
          <div><span className="eyebrow"><span className="eyebrow-line"/> SonoraLab / ANNUAL AWARDS</span><h2>ТВОЙ ТРУД.<br/><em>ТВОЯ НАГРАДА.</em></h2></div>
          <div className="awards-edition">FIRST EDITION<br/><b>2026</b></div>
        </div>
        <p className="sonora-awards-lead">SONORA AWARDS — ежегодное признание артистов, релизов и творческих идей, которые формируют звучание нашего лейбла.</p>
        <div className="sonora-awards-grid">
          <article className="sonora-award-card award-winner"><span className="award-number">01 / ARTIST</span><div className="award-icon">✦</div><span className="award-winner-label">WINNER 2026</span><h3>АРТИСТ ГОДА</h3><p className="award-recipient">СПЛЕТНИЦА</p><span className="award-status">ПОБЕДИТЕЛЬ</span></article>
          <article className="sonora-award-card award-winner"><span className="award-number">02 / RELEASE</span><div className="award-icon">◈</div><span className="award-winner-label">WINNERS 2026</span><h3>РЕЛИЗ ГОДА</h3><p className="award-recipient">«БЭЙБИ НА ПАТИ»<br/>«КИСА»</p><span className="award-status">ПОБЕДИТЕЛИ</span></article>
          <article className="sonora-award-card award-winner"><span className="award-number">03 / BREAKTHROUGH</span><div className="award-icon">↗</div><span className="award-winner-label">WINNER 2026</span><h3>ПРОРЫВ ГОДА</h3><p className="award-recipient">SMOKED BAE</p><span className="award-status">ПОБЕДИТЕЛЬ</span></article>
          <article className="sonora-award-card"><span className="award-number">04 / VISUAL</span><div className="award-icon">✧</div><h3>ВИЗУАЛЬНЫЙ СТИЛЬ</h3><p>Специальная номинация SONORA AWARDS 2026. Победитель будет объявлен отдельно.</p><span className="award-status">ОТКРЫТАЯ НОМИНАЦИЯ</span></article>
        </div>
        <div className="sonora-awards-foot"><span>THE FIRST CHAPTER DESERVES TO BE CELEBRATED.</span><span>OFFICIAL WINNERS · 13.12.2026</span></div>
      </section>

      <section className="sonora-hall section-pad" id="hall-of-fame">
        <div className="sonora-hall-head">
          <div><span className="eyebrow"><span className="eyebrow-line"/> SonoraLab / HALL OF FAME</span><h2>ИМЕНА,<br/><em>КОТОРЫЕ ВОШЛИ В ИСТОРИЮ.</em></h2></div>
          <span className="sonora-hall-edition">CLASS OF<br/><b>2026</b></span>
        </div>
        <p className="sonora-hall-lead">Первые победители SONORA AWARDS навсегда становятся частью истории лейбла.</p>
        <div className="sonora-hall-grid">
          <article><span>01 / ARTIST OF THE YEAR</span><strong>СПЛЕТНИЦА</strong><small>АРТИСТ ГОДА · 2026</small><i>✦</i></article>
          <article><span>02 / RELEASE OF THE YEAR</span><strong>БЭЙБИ НА ПАТИ<br/>«КИСА»</strong><small>РЕЛИЗ ГОДА · 2026</small><i>◈</i></article>
          <article><span>03 / BREAKTHROUGH</span><strong>SMOKED BAE</strong><small>ПРОРЫВ ГОДА · 2026</small><i>↗</i></article>
        </div>
        <div className="sonora-hall-foot"><span>THE FIRST GENERATION.</span><a href="#awards">СМОТРЕТЬ SONORA AWARDS ↗</a></div>
      </section>

      <section className="intro-section section-pad" id="about">
        <div className="section-kicker">01 / КТО МЫ</div>
        <div className="intro-content">
          <h2>МУЗЫКА НЕ ДОЛЖНА<br/>ЗНАТЬ <span>ГРАНИЦ.</span></h2>
          <div className="intro-aside"><p>SonoraLab — независимый музыкальный лейбл для артистов с собственным голосом. Мы верим в идеи, смелые решения и музыку, которая остаётся с тобой.</p><button className="round-link" onClick={() => go('apply')}><ArrowUpRight/></button></div>
        </div>
        <div className="principles">
          <article><span>01</span><Music2/><h3>СВОЙ ЗВУК</h3><p>Поддерживаем индивидуальность и не диктуем, какой должна быть твоя музыка.</p></article>
          <article><span>02</span><Globe2/><h3>БЕЗ ГРАНИЦ</h3><p>Работаем над тем, чтобы твои релизы находили слушателей по всему миру.</p></article>
          <article><span>03</span><Sparkles/><h3>ОДНА КОМАНДА</h3><p>Строим долгосрочные отношения и растём вместе с нашими артистами.</p></article>
        </div>
      </section>



      <section className="sonora-plans section-pad" id="functions">
        <div className="sonora-plans-head">
          <div><span className="eyebrow"><span className="eyebrow-line"/> SonoraLab / ARTIST EXPERIENCE</span><h2>ВОЗМОЖНОСТИ<br/><em>ТВОЕГО ЗВУКА.</em></h2></div>
          <span className="sonora-plans-stamp">SONORA<br/><b>MEMBERSHIP</b></span>
        </div>
        <p className="sonora-plans-lead">Выбирай уровень возможностей и развивай свой музыкальный проект вместе с SonoraLab.</p>
        <div className="sonora-plans-grid">
          <article className="sonora-plan-card">
            <div className="sonora-plan-top"><span>01 / MEMBERSHIP</span><span className="sonora-plan-mark">SD</span></div>
            <h3>SONORA <em>ARTIST</em></h3>
            <p className="sonora-plan-description">Всё необходимое для уверенного старта и управления музыкальной карьерой.</p>
            <ul>
              <li>Личный кабинет артиста и SONORA ID</li>
              <li>Отправка синглов, EP и альбомов</li>
              <li>Отслеживание статусов релизов</li>
              <li>Профиль артиста и дискография</li>
              <li>Уведомления и поддержка лейбла</li>
            </ul>
            <div className="sonora-plan-bottom"><span>БАЗОВЫЙ УРОВЕНЬ</span><b>ARTIST</b></div>
          </article>
          <article className="sonora-plan-card sonora-plan-pro">
            <div className="sonora-plan-top"><span>02 / ADVANCED MEMBERSHIP</span><span className="sonora-plan-mark">✦ PRO</span></div>
            <h3>SONORA <em>PRO</em></h3>
            <p className="sonora-plan-description">Расширенные инструменты для артистов, которые хотят большего от своей музыки.</p>
            <ul>
              <li>Все возможности SONORA ARTIST</li>
              <li>Расширенная статистика и аналитика</li>
              <li>Приоритетная модерация релизов</li>
              <li>Расширенные инструменты смарт-ссылок</li>
              <li>Дополнительное оформление профиля</li>
              <li>Эксклюзивный значок PRO</li>
            </ul>
            <div className="sonora-plan-bottom"><span>РАСШИРЕННЫЙ УРОВЕНЬ</span><b>PRO ✦</b></div>
          </article>
        </div>
        <div className="sonora-plans-trial"><span>✦</span><div><b>ОТКРЫТ ДОСТУП КО ВСЕМ ВОЗМОЖНОСТЯМ</b><p>SONORA ARTIST и SONORA PRO доступны бесплатно до 1 января 2027 года. Условия и стоимость подписок будут объявлены отдельно.</p></div><span>2026 — 2027</span></div>
      </section>

      <section className="smartlink-showcase section-pad" id="smart-links">
        <div className="smartlink-preview">
          <div className="smartlink-preview-bar"><span className="smartlink-window-dots">● ● ●</span><span>sonoralab.link / release</span><span>↗</span></div>
          <div className="smartlink-preview-body">
            <div className="smartlink-cover"><AudioLines size={42}/><span>SONORA<br/>RELEASE</span></div>
            <div className="smartlink-preview-info"><span className="smartlink-label">SONORALAB SMART LINK</span><h3>Одна ссылка.<br/>Вся твоя музыка.</h3><p>Собери площадки в одном месте и делись релизом со слушателями.</p><div className="smartlink-platforms"><span>Я.МУЗЫКА</span><span>VK</span><span>APPLE</span><span>SPOTIFY</span></div></div>
          </div>
        </div>
        <div className="smartlink-copy"><span className="eyebrow"><span className="eyebrow-line"/> SONORALAB / SMART LINKS</span><h2>ТВОЙ РЕЛИЗ.<br/><em>ОДНА ССЫЛКА.</em></h2><p>Создавай персональные страницы релизов, объединяй ссылки на стриминговые площадки и делись музыкой в социальных сетях. Инструмент доступен в кабинете артиста.</p><button className="button button-dark" onClick={() => go('login')}>Открыть кабинет <ArrowUpRight size={17}/></button></div>
      </section>

      <section className="partner-section section-pad" id="partners">
        <div className="section-kicker">02 / DISTRIBUTION NETWORK</div>
        <div className="partner-content">
          <div><span className="eyebrow"><span className="eyebrow-line"/> OUR PARTNERS</span><h2>СИЛЬНЕЕ<br/><em>ВМЕСТЕ.</em></h2></div>
          <div className="partner-copy"><p>Мы сотрудничаем с музыкальными дистрибьюторами, которые помогают артистам SonoraLab выпускать музыку и находить свою аудиторию. Партнёрства указываем только после подтверждения.</p><div className="partner-names"><span>ЦИФРОВАЯ ДИСТРИБУЦИЯ</span><span>ПРОВЕРЕННЫЕ ПАРТНЁРСТВА</span></div></div>
        </div>
        <div className="home-partner-grid">
          <article className="home-partner-card"><span>01 / DISTRIBUTION</span><strong className="home-freshtunes">FreshTunes</strong><p>Цифровая музыкальная дистрибуция.</p><a href="https://freshtunes.com/" target="_blank" rel="noreferrer">Официальный сайт <ArrowUpRight size={15}/></a></article>
          <article className="home-partner-card"><span>02 / DISTRIBUTION</span><strong className="home-reboot">РЕБУТ</strong><p>Музыкальная дистрибуция для артистов.</p><a href="https://rebootdistribution.ru/" target="_blank" rel="noreferrer">Официальный сайт <ArrowUpRight size={15}/></a></article>
          <article className="home-partner-card"><span>03 / PLATFORM PARTNER</span><strong className="home-aetherlab">AetherLab</strong><p>Музыкальная платформа. SonoraLab представлен в AetherLab в роли лейбла.</p><button onClick={() => go('partners')}>Подробнее <ArrowUpRight size={15}/></button></article>
          <article className="home-partner-more"><span>SONORALAB / NETWORK</span><h3>ОТКРЫТЫ<br/>К НОВЫМ<br/><em>СВЯЗЯМ.</em></h3><button onClick={() => go('partners')}>Все партнёры <ArrowUpRight size={16}/></button></article>
        </div>
      </section>

      <section className="statement">
        <div className="statement-top"><span>SonoraLab MANIFESTO</span><span>02 / OUR PHILOSOPHY</span></div>
        <p>NOT JUST<br/>ANOTHER <em>LABEL.</em></p>
        <div className="statement-bottom"><span>Мы не ищем похожих.<br/>Мы ищем настоящих.</span><AudioLines size={30}/></div>
      </section>

      <section className="news-section section-pad" id="news">
        <div className="section-kicker">03 / НОВОСТИ SONORA</div>
        <div className="news-heading">
          <div><span className="eyebrow"><span className="eyebrow-line"/> SonoraLab / UPDATE</span><h2>НОВОЕ ДЛЯ<br/><em>ТВОЕЙ МУЗЫКИ.</em></h2></div>
          <span className="news-date">06.12.2026</span>
        </div>
        <article className="news-feature">
          <div className="news-feature-top"><span>ФУНКЦИЯ · SMART LINKS</span><span>SONORA UPDATE</span></div>
          <h3>СМАРТ-СCЫЛКИ<br/><em>УЖЕ ДОСТУПНЫ.</em></h3>
          <p>В кабинете артиста SonoraLab появился новый инструмент — смарт-ссылки. Теперь можно собрать все ссылки на музыкальные площадки на одной красивой странице и поделиться ею со слушателями.</p>
          <ul>
            <li>Добавляй ссылки на Spotify, Apple Music, Яндекс Музыку, VK Музыку, YouTube Music и Deezer.</li>
            <li>Указывай UPC релиза и добавляй обложку прямо из галереи телефона.</li>
            <li>Публикуй одну ссылку для слушателей, редактируй её и при необходимости отключай.</li>
            <li>Смотри статистику открытий страницы и переходов на площадки.</li>
          </ul>
          <div className="news-feature-bottom"><span>ОДНА ССЫЛКА — ВСЕ ПЛОЩАДКИ.</span><span>SonoraLab © 2026</span></div>
        </article>
      </section>


      <section className="faq-section section-pad" id="faq">
        <div className="section-kicker">04 / ПОМОЩЬ И ОТВЕТЫ</div>
        <div className="faq-heading"><div><span className="eyebrow"><span className="eyebrow-line"/> SonoraLab / FAQ</span><h2>ЕСТЬ <em>ВОПРОСЫ?</em></h2></div><p>Коротко отвечаем на самое важное о работе с SonoraLab.</p></div>
        <div className="faq-list">
          {[
            {q:'Сколько длится модерация релиза?',a:'Модерация релизов в SonoraLab проходит не больше 6 часов. После проверки статус релиза обновится в кабинете артиста.'},
            {q:'Как попасть в SonoraLab?',a:'Отправь заявку через раздел «Артистам». Администрация изучит информацию о тебе и твоей музыке. Доступ в кабинет предоставляется после одобрения заявки.'},
            {q:'С какими дистрибьюторами вы работаете?',a:'Партнёрская сеть SonoraLab формируется. Мы сообщим о компаниях и способах дистрибуции после официального подтверждения сотрудничества.'},
            {q:'Где я могу следить за статусом релиза?',a:'Все отправленные релизы и их текущие статусы доступны в личном кабинете артиста SonoraLab.'},
            {q:'Как связаться с поддержкой?',a:'Войдите в личный кабинет артиста и откройте раздел «Поддержка», чтобы отправить обращение администрации.'},
            {q:'Можно ли создать смарт-ссылку для релиза?',a:'Да. В кабинете доступен раздел «Смарт-ссылки»: добавь ссылки на музыкальные площадки, обложку и UPC релиза.'}
          ].map((item,index)=><article className={openFaq===index?'faq-item faq-item-open':'faq-item'} key={item.q}>
            <button className="faq-question" onClick={()=>setOpenFaq(openFaq===index?-1:index)} aria-expanded={openFaq===index}><span><small>0{index+1}</small>{item.q}</span><ChevronDown size={18}/></button>
            {openFaq===index&&<div className="faq-answer"><p>{item.a}</p></div>}
          </article>)}
        </div>
      </section>

      <section className="apply-banner section-pad">
        <div className="section-kicker">02 / ДЛЯ АРТИСТОВ</div>
        <div className="apply-banner-content"><div><h2>ТВОЯ МУЗЫКА<br/>НАЧИНАЕТСЯ <em>ЗДЕСЬ.</em></h2><p>Расскажи нам о себе. Возможно, это начало чего-то большого.</p></div><button className="button button-dark" onClick={() => go('apply')}>Отправить заявку <ArrowUpRight size={17}/></button></div>
        <div className="apply-foot"><span>APPLICATIONS · OPEN</span><span>SonoraLab © 2026</span></div>
      </section>
    </main>}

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