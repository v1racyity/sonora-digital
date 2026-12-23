import { ArrowDownRight, ArrowRight, ArrowUpRight, AudioLines, Globe2, Layers3, Music2, Radio, Sparkles, Users } from 'lucide-react';

export default function HomePage({ go }) {
  const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  return <main className="sl-home">
    <section className="sl-hero">
      <div className="sl-hero-grid">
        <div className="sl-hero-copy">
          <div className="sl-kicker"><span/> INDEPENDENT MUSIC COMPANY <b>·</b> EST. 2026</div>
          <h1>МУЗЫКА<br/>БЕЗ <i>РАМОК.</i></h1>
          <p>SonoraLab — пространство для артистов с собственным звучанием. От первой идеи до релиза, который услышит мир.</p>
          <div className="sl-hero-actions"><button onClick={() => go('apply')}>Стать артистом <ArrowUpRight size={18}/></button><button className="sl-quiet-button" onClick={() => jump('sl-about')}>Исследовать SonoraLab <ArrowDownRight size={17}/></button></div>
          <div className="sl-hero-foot"><span>NEW SOUND. NEW PERSPECTIVE.</span><span>SCROLL TO EXPLORE ↓</span></div>
        </div>
        <div className="sl-hero-visual" aria-label="Абстрактная композиция SonoraLab">
          <div className="sl-visual-orbit sl-orbit-a"/><div className="sl-visual-orbit sl-orbit-b"/>
          <div className="sl-visual-core"><AudioLines size={56}/><span>SONORA<br/><b>LAB</b></span></div>
          <div className="sl-visual-tag sl-tag-top">S / LAB <span>001</span></div><div className="sl-visual-tag sl-tag-bottom">SOUND IS<br/>A LANGUAGE.</div>
          <div className="sl-visual-side">INDEPENDENT BY NATURE · 2026</div>
        </div>
      </div>
      <div className="sl-hero-strip"><span>ARTIST DEVELOPMENT</span><i>✳</i><span>DIGITAL DISTRIBUTION</span><i>✳</i><span>CREATIVE COMMUNITY</span><i>✳</i><span>ARTIST DEVELOPMENT</span></div>
    </section>

    <section className="sl-intro" id="sl-about">
      <div className="sl-section-label">01 / WHO WE ARE <span>SONORALAB — 2026</span></div>
      <div className="sl-intro-layout"><h2>НЕ ПРОСТО<br/><em>ЛЕЙБЛ.</em></h2><div><p className="sl-intro-lead">Мы создаём среду, в которой артист может оставаться собой и двигаться дальше.</p><p className="sl-muted">Нам важны индивидуальность, честное творчество и долгосрочное развитие. Мы соединяем музыку, людей и цифровые инструменты в одной экосистеме.</p><button className="sl-inline-link" onClick={() => go('apply')}>Познакомиться с нами <ArrowUpRight size={17}/></button></div></div>
      <div className="sl-values"><article><span>01</span><Music2/><h3>СВОЙ ГОЛОС</h3><p>Поддерживаем артистов и их уникальное звучание.</p></article><article><span>02</span><Globe2/><h3>ШИРЕ ГРАНИЦ</h3><p>Помогаем музыке находить слушателей на площадках.</p></article><article><span>03</span><Users/><h3>ОДНА КОМАНДА</h3><p>Строим отношения, в которых можно расти вместе.</p></article></div>
    </section>

    <section className="sl-platform">
      <div className="sl-section-label">02 / ARTIST PLATFORM <span>TOOLS FOR YOUR NEXT STEP</span></div>
      <div className="sl-platform-head"><h2>ТВОЯ МУЗЫКА.<br/><em>ТВОИ ИНСТРУМЕНТЫ.</em></h2><p>Всё важное для работы с лейблом — в одном личном пространстве.</p></div>
      <div className="sl-tool-grid">
        <article className="sl-tool sl-tool-main"><div className="sl-tool-top"><span>01 / PERSONAL SPACE</span><Layers3/></div><div className="sl-tool-symbol"><AudioLines size={48}/></div><h3>ЛИЧНЫЙ КАБИНЕТ</h3><p>Управляй своим профилем, следи за релизами и оставайся на связи с командой SonoraLab.</p><button onClick={() => go('login')}>Перейти в кабинет <ArrowUpRight size={16}/></button></article>
        <article className="sl-tool"><div className="sl-tool-top"><span>02 / RELEASES</span><Radio/></div><div className="sl-tool-number">01—∞</div><h3>ТВОИ РЕЛИЗЫ</h3><p>Подача синглов, EP и альбомов, статусы модерации и предстоящие выходы.</p></article>
        <article className="sl-tool"><div className="sl-tool-top"><span>03 / SMART LINKS</span><Sparkles/></div><div className="sl-tool-number">ONE LINK.</div><h3>СМАРТ-СCЫЛКИ</h3><p>Объединяй музыкальные площадки на одной странице и делись релизом.</p></article>
      </div>
    </section>

    <section className="sl-partners">
      <div className="sl-section-label">03 / OUR NETWORK <span>PARTNERS & REPRESENTATIVES</span></div>
      <div className="sl-partners-head"><h2>СВЯЗИ,<br/><em>КОТОРЫЕ ДВИГАЮТ.</em></h2><div><p>SonoraLab развивает сотрудничество с музыкальными сервисами и платформами, чтобы открывать артистам новые возможности.</p><button className="sl-inline-link" onClick={() => go('partners')}>Все партнёры <ArrowUpRight size={17}/></button></div></div>
      <div className="sl-partner-row"><div className="sl-partner-name">FreshTunes</div><div className="sl-partner-type">DIGITAL DISTRIBUTION</div><a href="https://freshtunes.com/" target="_blank" rel="noreferrer">Сайт <ArrowUpRight size={16}/></a></div>
      <div className="sl-partner-row"><div className="sl-partner-name sl-reboot">РЕБУТ</div><div className="sl-partner-type">DIGITAL DISTRIBUTION</div><a href="https://rebootdistribution.ru/" target="_blank" rel="noreferrer">Сайт <ArrowUpRight size={16}/></a></div>
      <div className="sl-partner-row"><div className="sl-partner-name sl-aether">AetherLab</div><div className="sl-partner-type">PLATFORM PARTNER</div><button onClick={() => go('partners')}>Подробнее <ArrowUpRight size={16}/></button></div>
    </section>

    <section className="sl-news">
      <div className="sl-section-label">04 / WHAT'S HAPPENING <span>SONORALAB JOURNAL</span></div>
      <div className="sl-news-layout"><div><div className="sl-news-date">23.12.2026 <span>· PLATFORM UPDATE</span></div><h2>НОВАЯ<br/><em>ГЛАВА SONORALAB.</em></h2></div><div className="sl-news-card"><span className="sl-news-pill">В РАЗРАБОТКЕ</span><h3>Большое обновление платформы</h3><p>Мы готовим новый визуальный стиль, полностью обновлённые кабинеты, улучшенную систему релизов и новые инструменты для артистов.</p><button onClick={() => jump('sl-roadmap')}>Что готовим <ArrowUpRight size={16}/></button></div></div>
    </section>

    <section className="sl-roadmap" id="sl-roadmap"><div className="sl-section-label">05 / NEXT CHAPTER <span>THE FUTURE IS IN MOTION</span></div><h2>ДАЛЬШЕ —<br/><em>БОЛЬШЕ.</em></h2><div className="sl-roadmap-grid"><article><span>01 / PLATFORM</span><h3>НОВЫЙ ИНТЕРФЕЙС</h3><p>Переосмысление главной страницы и кабинетов SonoraLab.</p><b>В РАБОТЕ</b></article><article><span>02 / TECHNOLOGY</span><h3>SONORA AI</h3><p>Собственный AI-проект и развитие цифровой экосистемы.</p><b>В РАЗРАБОТКЕ</b></article><article><span>03 / COMMUNITY</span><h3>НОВЫЕ ВОЗМОЖНОСТИ</h3><p>Больше инструментов, коммуникации и поддержки артистов.</p><b>В ПЛАНАХ</b></article></div></section>

    <section className="sl-cta"><div className="sl-cta-mark"><AudioLines size={34}/></div><div><span>YOUR NEXT CHAPTER STARTS HERE</span><h2>ТВОЙ ЗВУК<br/>ЗАСЛУЖИВАЕТ <em>БОЛЬШЕГО.</em></h2><p>Расскажи нам о своём проекте. Давай создавать следующую историю вместе.</p></div><button onClick={() => go('apply')}>Подать заявку <ArrowRight size={18}/></button></section>
  </main>;
}
