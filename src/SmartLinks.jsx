import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './supabase.js';
import { ArrowUpRight, BarChart3, Copy, ExternalLink, Link2, Plus, Trash2, Power, X, Music2 } from 'lucide-react';

const PLATFORMS = [
  ['spotify', 'Spotify'], ['apple_music', 'Apple Music'], ['yandex_music', 'Яндекс Музыка'],
  ['vk_music', 'VK Музыка'], ['youtube_music', 'YouTube Music'], ['deezer', 'Deezer'],
];
const emptyForm = { release_title: '', upc: '', cover_url: '', spotify: '', apple_music: '', yandex_music: '', vk_music: '', youtube_music: '', deezer: '' };
const slugify = (value) => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

export function PublicSmartLink({ slug }) {
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let live = true;
    supabase.from('smart_links').select('id,slug,release_title,artist_name,cover_url,platform_links')
      .eq('slug', slug).eq('is_active', true).maybeSingle()
      .then(async ({ data }) => {
        if (!live) return;
        setItem(data || null);
        setLoading(false);
        if (data) await supabase.from('smart_link_clicks').insert({ smart_link_id: data.id, platform: 'page' });
      });
    return () => { live = false; };
  }, [slug]);
  const platforms = useMemo(() => PLATFORMS.filter(([key]) => item?.platform_links?.[key]), [item]);
  if (loading) return <main className="smart-public"><p>Загружаем страницу...</p></main>;
  if (!item) return <main className="smart-public"><div className="smart-public-card"><h1>Ссылка недоступна</h1><p>Возможно, страница удалена или временно отключена.</p><a href="/">SONORA DIGITAL</a></div></main>;
  const cover = item.cover_url;
  return <main className="smart-public">
    <div className="smart-public-card">
      <div className="smart-public-brand">SONORA <span>DIGITAL</span></div>
      {cover ? <img className="smart-public-cover" src={cover} alt={item.release_title}/> : <div className="smart-public-cover smart-public-placeholder"><Music2 size={48}/></div>}
      <p className="smart-public-kicker">LISTEN EVERYWHERE</p>
      <h1>{item.release_title}</h1>
      <p className="smart-public-artist">{item.artist_name}</p>
      <div className="smart-public-platforms">
        {platforms.map(([key, label]) => <a key={key} href={item.platform_links[key]} target="_blank" rel="noreferrer"
          onClick={() => supabase.from('smart_link_clicks').insert({ smart_link_id: item.id, platform: key })}>
          <span>{label}</span><ArrowUpRight size={17}/>
        </a>)}
      </div>
      <footer>POWERED BY <b>SONORA DIGITAL</b></footer>
    </div>
  </main>;
}

export default function ArtistSmartLinks({ user, profile }) {
  const [rows, setRows] = useState([]);
  const [clicks, setClicks] = useState({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const coverInputRef = useRef(null);
  const [coverBusy, setCoverBusy] = useState(false);

  const load = async () => {
    setLoading(true); setError('');
    const { data, error: loadError } = await supabase.from('smart_links').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
    if (loadError) setError('Не удалось загрузить смарт-ссылки. Проверь SQL-настройки раздела.');
    else {
      setRows(data || []);
      if (data?.length) {
        const { data: events } = await supabase.from('smart_link_clicks').select('smart_link_id,platform').in('smart_link_id', data.map(x => x.id));
        const counts = {};
        (events || []).forEach(x => { counts[x.smart_link_id] = (counts[x.smart_link_id] || 0) + 1; });
        setClicks(counts);
      }
    }
    setLoading(false);
  };
  useEffect(() => { load(); }, [user.id]);

  const openCreate = () => { setEditing(null); setForm({ ...emptyForm }); setShowForm(true); setError(''); setNotice(''); };
  const openEdit = (row) => {
    setEditing(row);
    setForm({ release_title: row.release_title || '', upc: row.upc || '', cover_url: row.cover_url || '', ...Object.fromEntries(PLATFORMS.map(([key]) => [key, row.platform_links?.[key] || ''])) });
    setShowForm(true); setError(''); setNotice('');
  };
  const handleCoverSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Выбери файл изображения.'); return; }
    if (file.size > 10 * 1024 * 1024) { setError('Размер обложки не должен превышать 10 МБ.'); return; }
    setCoverBusy(true); setError('');
    const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
    const path = user.id + '/' + Date.now() + '-' + safeName;
    const { error: uploadError } = await supabase.storage.from('smart-link-covers').upload(path, file, { upsert: true, contentType: file.type });
    if (uploadError) setError('Не удалось загрузить обложку. Проверь SQL-настройки хранилища: ' + uploadError.message);
    else {
      const { data } = supabase.storage.from('smart-link-covers').getPublicUrl(path);
      setForm(f => ({ ...f, cover_url: data.publicUrl }));
      setNotice('Обложка загружена.');
    }
    setCoverBusy(false);
  };

  const save = async (e) => {
    e.preventDefault(); setBusy(true); setError(''); setNotice('');
    const title = form.release_title.trim();
    const platform_links = Object.fromEntries(PLATFORMS.filter(([key]) => form[key].trim()).map(([key]) => [key, form[key].trim()]));
    if (!Object.keys(platform_links).length) { setError('Добавь хотя бы одну ссылку на музыкальную площадку.'); setBusy(false); return; }
    for (const url of Object.values(platform_links)) {
      try { const parsed = new URL(url); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error(); }
      catch { setError('Проверь адреса ссылок: используй полные ссылки, начинающиеся с https://'); setBusy(false); return; }
    }
    const base = { release_title: title, upc: form.upc.trim() || null, artist_name: profile.artist_name, cover_url: form.cover_url.trim() || null, platform_links, updated_at: new Date().toISOString() };
    let result;
    if (editing) result = await supabase.from('smart_links').update(base).eq('id', editing.id).eq('user_id', user.id);
    else {
      const baseSlug = slugify(title) || 'release';
      const slug = baseSlug + '-' + Math.random().toString(36).slice(2, 6);
      result = await supabase.from('smart_links').insert({ ...base, user_id: user.id, slug });
    }
    if (result.error) setError('Не удалось сохранить. ' + result.error.message);
    else { setShowForm(false); setNotice(editing ? 'Смарт-ссылка обновлена.' : 'Смарт-ссылка опубликована.'); await load(); }
    setBusy(false);
  };
  const toggle = async (row) => {
    const { error: updateError } = await supabase.from('smart_links').update({ is_active: !row.is_active }).eq('id', row.id).eq('user_id', user.id);
    if (updateError) setError('Не удалось изменить статус ссылки.');
    else await load();
  };
  const remove = async (row) => {
    if (!window.confirm('Удалить смарт-ссылку? Это действие нельзя отменить.')) return;
    const { error: deleteError } = await supabase.from('smart_links').delete().eq('id', row.id).eq('user_id', user.id);
    if (deleteError) setError('Не удалось удалить ссылку.');
    else { setNotice('Смарт-ссылка удалена.'); await load(); }
  };
  const shareUrl = (row) => window.location.origin + window.location.pathname + '?smart=' + encodeURIComponent(row.slug);
  const copy = async (row) => {
    try { await navigator.clipboard.writeText(shareUrl(row)); setNotice('Ссылка скопирована.'); }
    catch { setNotice('Не удалось скопировать автоматически: ' + shareUrl(row)); }
  };

  return <section className="artist-feature-panel smart-links-panel">
    <div className="artist-feature-heading"><div><span className="eyebrow">SONORA DIGITAL / SMART LINKS</span><h2>СМАРТ-СCЫЛКИ</h2><p>Одна страница — все площадки, где слушают твою музыку.</p></div><button className="button button-dark" onClick={openCreate}><Plus size={16}/> Создать ссылку</button></div>
    <div className="smart-links-summary"><div><Link2/><b>{rows.length}</b><span>Создано ссылок</span></div><div><BarChart3/><b>{Object.values(clicks).reduce((a,b)=>a+b,0)}</b><span>Переходов</span></div></div>
    {error && <p className="admin-error" role="alert">{error}</p>}{notice && <p className="artist-success">{notice}</p>}
    {showForm && <form className="smart-link-form" onSubmit={save}>
      <div className="smart-form-title"><h3>{editing ? 'Редактировать ссылку' : 'Новая смарт-ссылка'}</h3><button type="button" onClick={()=>setShowForm(false)} aria-label="Закрыть"><X size={18}/></button></div>
      <label>Название релиза<input required value={form.release_title} onChange={e=>setForm(f=>({...f,release_title:e.target.value}))} placeholder="Название трека или альбома"/></label>
      <label>UPC релиза<input inputMode="numeric" value={form.upc} onChange={e=>setForm(f=>({...f,upc:e.target.value.replace(/\\D/g,'').slice(0,14)}))} placeholder="Например, 4601234567890" maxLength={14}/></label>
      <div className="smart-cover-picker">
        <div className="smart-cover-preview">{form.cover_url ? <img src={form.cover_url} alt="Предпросмотр обложки"/> : <Music2 size={28}/>}</div>
        <div className="smart-cover-controls">
          <b>Обложка релиза</b>
          <span>Выбери изображение прямо из галереи телефона (до 10 МБ).</span>
          <input ref={coverInputRef} className="smart-cover-file" type="file" accept="image/*" onChange={handleCoverSelect}/>
          <button type="button" className="smart-cover-button" disabled={coverBusy} onClick={()=>coverInputRef.current?.click()}>{coverBusy ? 'Загружаем...' : 'Выбрать из галереи'}</button>
        </div>
      </div>
      <label>Или укажи ссылку на обложку<input type="url" value={form.cover_url} onChange={e=>setForm(f=>({...f,cover_url:e.target.value}))} placeholder="https://..."/></label>
      <div className="smart-platform-grid">{PLATFORMS.map(([key,label])=><label key={key}>{label}<input type="url" value={form[key]} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} placeholder="https://..."/></label>)}</div>
      <div className="smart-form-actions"><button className="button button-dark" disabled={busy}>{busy ? 'Сохраняем...' : editing ? 'Сохранить изменения' : 'Опубликовать'} <ArrowUpRight size={16}/></button><button type="button" className="smart-cancel" onClick={()=>setShowForm(false)}>Отмена</button></div>
    </form>}
    {loading ? <p className="smart-empty">Загружаем твои ссылки...</p> : rows.length === 0 ? <div className="smart-empty"><Link2 size={28}/><h3>Пока нет смарт-ссылок</h3><p>Создай первую страницу и собери все ссылки на музыку в одном месте.</p><button className="button button-dark" onClick={openCreate}>Создать первую ссылку <ArrowUpRight size={16}/></button></div> :
      <div className="smart-link-list">{rows.map(row=><article className="smart-link-row" key={row.id}>
        <div className="smart-link-cover">{row.cover_url ? <img src={row.cover_url} alt=""/> : <Music2/>}</div>
        <div className="smart-link-info"><h3>{row.release_title}</h3><p>{row.artist_name} · {Object.keys(row.platform_links || {}).length} площадок</p><a href={shareUrl(row)} target="_blank" rel="noreferrer">{shareUrl(row)} <ExternalLink size={12}/></a><span className={row.is_active ? 'smart-active' : 'smart-inactive'}>{row.is_active ? 'Опубликована' : 'Отключена'} · {clicks[row.id] || 0} переходов</span></div>
        <div className="smart-link-actions"><button onClick={()=>copy(row)} title="Копировать ссылку"><Copy size={16}/></button><button onClick={()=>openEdit(row)} title="Редактировать">Изменить</button><button onClick={()=>toggle(row)} title={row.is_active ? 'Отключить' : 'Включить'}><Power size={16}/></button><button onClick={()=>remove(row)} title="Удалить"><Trash2 size={16}/></button></div>
      </article>)}</div>}
    <p className="smart-footnote">Статистика считает открытия страницы и нажатия на кнопки площадок. Ссылки доступны, пока они опубликованы.</p>
  </section>;
}
