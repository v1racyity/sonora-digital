import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { ArrowUpRight, MessageCircle, Plus, Send, Newspaper, RefreshCw, X } from 'lucide-react';

const categories = [
  ['release', 'Вопрос по релизу'],
  ['account', 'Аккаунт и доступ'],
  ['payments', 'Финансы и выплаты'],
  ['other', 'Другое'],
];

const statusText = { open: 'Открыто', in_progress: 'Рассматривается', resolved: 'Решено' };

export default function ArtistCommunity({ user, initialSection = 'support' }) {
  const [section, setSection] = useState(initialSection);
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [news, setNews] = useState([]);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('release');
  const [draft, setDraft] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadTickets = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from('support_tickets').select('*').order('created_at', { ascending: false });
    if (queryError) setError('Не удалось загрузить обращения. Проверь SQL-политики Supabase.');
    else setTickets(data || []);
  }, []);

  const loadNews = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from('news_posts').select('id,title,body,image_url,created_at')
      .eq('published', true).order('created_at', { ascending: false });
    if (queryError) setError('Не удалось загрузить новости.');
    else {
      const verifiedPost = {
        id: 'sonora-update-05-verified',
        title: 'SONORA DIGITAL 0.5 — SONORA VERIFIED',
        body: 'В SONORA DIGITAL появилось официальное подтверждение артистов — SONORA VERIFIED. В Control Room администрация может выдать или снять синюю отметку VERIFIED для профиля артиста. После подтверждения значок отображается рядом со сценическим именем в кабинете. Верификация назначается только командой SONORA DIGITAL и не может быть включена самим артистом. Обновление направлено на то, чтобы выделять официально подтверждённые профили внутри лейбла.',
        image_url: null,
        created_at: '2026-12-05T13:00:00.000Z',
        version: '0.5'
      };
      const experiencePost = {
        id: 'sonora-update-05-experience',
        title: 'SONORA DIGITAL 0.5 — обновление кабинета артиста',
        body: 'SONORA DIGITAL представляет обновление 0.5. В кабинете артиста появились редактор текстов песен, статистика, центр уведомлений, раздел «Моя дискография», прослушивание демо и достижения со значками. Команда лейбла также получила инструменты для управления текстами песен и отправки уведомлений артистам. Обновление делает работу с релизами и коммуникацию с SONORA DIGITAL удобнее. Спасибо, что вы с нами — продолжаем развивать платформу.',
        image_url: null,
        created_at: '2026-12-05T14:00:00.000Z',
        version: '0.5'
      };
      const verificationOpenPost = {
        id: 'sonora-update-06-open-verification',
        title: 'SONORA DIGITAL 0.6 — OPEN VERIFICATION',
        body: 'SONORA DIGITAL представляет обновление 0.6 — OPEN VERIFICATION. Теперь каждый артист может самостоятельно подать заявку на получение существующей отметки VERIFIED прямо из личного кабинета. Перед отправкой необходимо заполнить профиль и иметь хотя бы один доставленный релиз. Все заявки проходят финальную проверку администрации SONORA DIGITAL. После одобрения существующая синяя галочка автоматически появляется рядом с именем артиста. Если заявка отклонена, артист увидит комментарий администрации и сможет исправить данные и подать её повторно. Верификация остаётся бесплатной.',
        image_url: null,
        created_at: '2026-12-06T02:00:00.000Z',
        version: '0.6'
      };
      const smoothPost = {
        id: 'sonora-update-052-smooth-motion',
        title: 'SONORA DIGITAL 0.5.2 — мобильный интерфейс и плавность',
        body: 'Выпущено небольшое обновление интерфейса SONORA DIGITAL. Мы улучшили отображение кабинета и элементов сайта на мобильных устройствах, адаптировали навигацию и карточки для удобного управления с телефона. Добавлены плавная прокрутка, мягкое появление разделов и панелей, а также аккуратные анимации кнопок и интерактивных элементов. Анимации автоматически сокращаются, если на устройстве включено системное ограничение движения. Обновление не затрагивает данные артистов, релизы и настройки аккаунтов.',
        image_url: null,
        created_at: '2026-12-06T00:00:00.000Z',
        version: '0.5.2'
      };
      const newYearPart1Post = {
        id: 'sonora-new-year-2027-part-1',
        title: 'НОВОГОДНЕЕ ОБНОВЛЕНИЕ PART 1 — SONORA DIGITAL',
        body: 'SONORA DIGITAL встречает 2027 год большим зимним обновлением! Первая часть новогоднего обновления посвящена новому визуальному стилю, итогам нашего первого года и будущим возможностям для артистов.\n\nНОВЫЙ ЗИМНИЙ ДИЗАЙН. Мы обновили оформление платформы: кабинет артиста, карточки профилей, разделы релизов и другие элементы получили единый зимний стиль в холодных синих оттенках. Интерфейс стал визуально цельнее и продолжает адаптироваться для комфортной работы с телефона.\n\nSONORA AWARDS 2026. В кабинете и на сайте мы отмечаем первые достижения нашего сообщества. Артистом года стала СПЛЕТНИЦА, релизами года — «БЭЙБИ НА ПАТИ» и «Киса», а прорывом года — Smoked Bae. Отдельная номинация «Визуальный стиль» пока остаётся открытой. Победители первой церемонии также вошли в SONORA HALL OF FAME.\n\nSONORA ARTIST И SONORA PRO. В разделе «Функции» теперь можно познакомиться с двумя уровнями возможностей платформы. SONORA ARTIST объединяет основные инструменты для работы с профилем и релизами, а SONORA PRO задуман как расширенный уровень с дополнительной аналитикой, приоритетной модерацией и инструментами продвижения. До 1 января 2027 года доступ ко всем заявленным возможностям предоставляется бесплатно. Стоимость, способы оплаты и условия подписки будут объявлены отдельно — платёжная система пока не подключена.\n\nИТОГИ ПЕРВОЙ ГЛАВЫ. За 2026 год SONORA DIGITAL прошла путь от идеи до работающей платформы и доставила на музыкальные площадки первые 7 релизов. Мы благодарим каждого артиста, кто доверил нам свою музыку и стал частью этой истории.\n\nЭТО ТОЛЬКО PART 1. Новогоднее обновление будет продолжаться: впереди новые улучшения кабинета, дополнительные инструменты и сюрпризы для артистов. Следите за новостями SONORA DIGITAL — продолжение уже готовится.\n\nYOUR SOUND. YOUR STORY. SONORA DIGITAL — NEW YEAR 2027.',
        image_url: null,
        created_at: '2026-12-13T06:30:00.000Z',
        version: 'NEW YEAR PART 1'
      };
      const launchPost = {
        id: 'sonora-launch-03',
        title: 'SONORA DIGITAL официально начинает работу',
        body: 'Мы рады объявить о запуске SONORA DIGITAL — независимого музыкального лейбла для артистов с собственным звучанием. Это первая новость в кабинете артиста и начало нашего общего пути. В кабинете уже доступны отправка релизов, профиль, поддержка и новости лейбла. Спасибо, что становишься частью SONORA DIGITAL. Впереди — новые возможности, релизы и обновления.',
        image_url: null,
        created_at: '2026-12-05T09:00:00.000Z',
        version: '0.3'
      };
      const updatePost = {
        id: 'sonora-update-04',
        title: 'SONORA DIGITAL 0.4 — новые возможности кабинета',
        body: 'Выпущено обновление кабинета артиста SONORA DIGITAL. Появились расширенные профили с аватаром и ссылками на площадки, уведомления об изменении статуса релиза и отображение UPC после доставки релиза. В Control Room добавлена статистика артистов и релизов. UPC проходит проверку формата и контрольной цифры; это не заменяет внешнюю проверку в GS1.',
        image_url: null,
        created_at: '2026-12-05T12:00:00.000Z',
        version: '0.4'
      };
      setNews([newYearPart1Post, verificationOpenPost, smoothPost, experiencePost, verifiedPost, updatePost, launchPost, ...(data || []).filter(post => ![newYearPart1Post.id, launchPost.id, updatePost.id, verifiedPost.id, experiencePost.id, smoothPost.id, verificationOpenPost.id].includes(post.id))]);
    }
  }, []);

  const loadMessages = useCallback(async (ticketId) => {
    const { data, error: queryError } = await supabase
      .from('support_messages').select('*').eq('ticket_id', ticketId)
      .order('created_at', { ascending: true });
    if (queryError) setError('Не удалось загрузить переписку.');
    else setMessages(data || []);
  }, []);

  useEffect(() => { loadTickets(); loadNews(); }, [loadTickets, loadNews]);
  useEffect(() => {
    if (!selected) { setMessages([]); return; }
    loadMessages(selected.id);
    const channel = supabase.channel('artist-ticket-' + selected.id)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'support_messages',
        filter: 'ticket_id=eq.' + selected.id
      }, payload => setMessages(old => old.some(m => m.id === payload.new.id) ? old : [...old, payload.new]))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selected, loadMessages]);

  const createTicket = async (event) => {
    event.preventDefault();
    if (!subject.trim()) return;
    setBusy(true); setError('');
    const { data, error: createError } = await supabase.from('support_tickets')
      .insert({ user_id: user.id, subject: subject.trim(), category })
      .select().single();
    if (createError) setError('Не удалось создать обращение. Проверь настройки базы данных.');
    else {
      setSubject(''); setShowNew(false);
      await loadTickets(); setSelected(data);
    }
    setBusy(false);
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    if (!draft.trim() || !selected || selected.status === 'resolved') return;
    setBusy(true); setError('');
    const body = draft.trim();
    const { data, error: sendError } = await supabase.from('support_messages')
      .insert({ ticket_id: selected.id, sender_id: user.id, body }).select().single();
    if (sendError) setError('Не удалось отправить сообщение.');
    else { setMessages(old => [...old, data]); setDraft(''); }
    setBusy(false);
  };

  return <section className="artist-community">
    <div className="artist-community-tabs">
      <button className={section === 'support' ? 'active' : ''} onClick={() => { setSection('support'); setSelected(null); }}>
        <MessageCircle size={16}/> Поддержка
      </button>
      <button className={section === 'news' ? 'active' : ''} onClick={() => setSection('news')}>
        <Newspaper size={16}/> Новости
        {news.length > 0 && <span className="community-count">{news.length}</span>}
      </button>
    </div>

    {error && <p className="admin-error" role="alert">{error}</p>}

    {section === 'support' && <div className="community-support">
      <div className="community-list">
        <div className="artist-section-title">
          <div><h2>МОИ ОБРАЩЕНИЯ</h2><span>SONORA SUPPORT</span></div>
          <button className="community-icon-button" onClick={loadTickets} aria-label="Обновить"><RefreshCw size={15}/></button>
        </div>
        <button className="button button-dark community-new-button" onClick={() => { setShowNew(true); setSelected(null); }}>
          <Plus size={16}/> Новое обращение
        </button>
        {showNew && <form className="community-new-form" onSubmit={createTicket}>
          <label>Тема обращения<input required value={subject} onChange={e => setSubject(e.target.value)} placeholder="Кратко опиши вопрос"/></label>
          <label>Категория<select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(([v,l]) => <option value={v} key={v}>{l}</option>)}</select></label>
          <div className="community-form-actions">
            <button type="button" onClick={() => setShowNew(false)}>Отмена</button>
            <button className="button button-dark" disabled={busy}>Создать <ArrowUpRight size={15}/></button>
          </div>
        </form>}
        {tickets.length === 0 && !showNew ? <div className="community-empty"><MessageCircle size={24}/><b>ОБРАЩЕНИЙ ПОКА НЕТ</b><span>Если понадобится помощь, создай новое обращение.</span></div> :
          tickets.map(ticket => <button key={ticket.id} className={'community-ticket ' + (selected?.id === ticket.id ? 'selected' : '')}
            onClick={() => { setSelected(ticket); setShowNew(false); }}>
            <span className="community-ticket-title">{ticket.subject}</span>
            <span className="community-ticket-meta">{new Date(ticket.created_at).toLocaleDateString('ru-RU')} · {statusText[ticket.status] || ticket.status}</span>
          </button>)}
      </div>
      <div className="community-chat">
        {!selected ? <div className="community-chat-placeholder"><MessageCircle size={30}/><b>SONORA SUPPORT</b><span>Выбери обращение или создай новое, чтобы начать диалог с командой лейбла.</span></div> :
          <>
            <div className="community-chat-head"><div><b>{selected.subject}</b><span>{statusText[selected.status] || selected.status}</span></div><button className="community-icon-button" onClick={() => setSelected(null)} aria-label="Закрыть"><X size={17}/></button></div>
            <div className="community-messages">
              {messages.length === 0 ? <p className="community-no-messages">Напиши первое сообщение — команда SONORA скоро ответит.</p> :
                messages.map(message => <div key={message.id} className={'community-message ' + (message.sender_id === user.id ? 'mine' : 'theirs')}>
                  <p>{message.body}</p><time>{new Date(message.created_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</time>
                </div>)}
            </div>
            {selected.status === 'resolved' ? <p className="community-resolved">Обращение закрыто. Создай новое, если нужна дополнительная помощь.</p> :
              <form className="community-send" onSubmit={sendMessage}>
                <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Напиши сообщение..." aria-label="Сообщение"/>
                <button disabled={busy || !draft.trim()} aria-label="Отправить"><Send size={17}/></button>
              </form>}
          </>}
      </div>
    </div>}

    {section === 'news' && <div className="community-news">
      <div className="artist-section-title"><div><h2>НОВОСТИ ЛЕЙБЛА</h2><span>SONORA NEWS</span></div><button className="community-icon-button" onClick={loadNews} aria-label="Обновить"><RefreshCw size={15}/></button></div>
      {news.length === 0 ? <div className="community-empty"><Newspaper size={25}/><b>ПОКА НЕТ НОВОСТЕЙ</b><span>Здесь появятся объявления и обновления SONORA DIGITAL.</span></div> :
        news.map(post => <article className="community-news-card" key={post.id}>
          {post.image_url && <img src={post.image_url} alt="" />}
          <div className="community-news-meta"><time>{new Date(post.created_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}</time><span className="community-news-version">UPDATE {post.version || '0.3'}</span></div>
          <h3>{post.title}</h3><p>{post.body}</p>
        </article>)}
    </div>}
  </section>;
}
