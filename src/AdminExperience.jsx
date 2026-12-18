import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { Bell, FileText, Send, Save, Trash2, RefreshCw, Newspaper, Plus, Eye, EyeOff } from 'lucide-react';

export default function AdminExperience() {
  const [tab, setTab] = useState('lyrics');
  const [lyrics, setLyrics] = useState([]);
  const [artists, setArtists] = useState([]);
  const [news, setNews] = useState([]);
  const [selected, setSelected] = useState('');
  const [editedText, setEditedText] = useState('');
  const [targetUser, setTargetUser] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [newsTitle, setNewsTitle] = useState('');
  const [newsBody, setNewsBody] = useState('');
  const [newsImage, setNewsImage] = useState('');
  const [editingNews, setEditingNews] = useState(null);
  const [newsPublished, setNewsPublished] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    const [lyricResult, artistResult] = await Promise.all([
      supabase.from('artist_lyrics').select('id,release_id,user_id,lyrics,updated_at,release_submissions(track_title,artist_name)').order('updated_at',{ascending:false}),
      supabase.from('artist_profiles').select('user_id,artist_name').order('artist_name')
    ]);
    if (lyricResult.error) setError('Не удалось загрузить тексты: '+lyricResult.error.message);
    else {
      setLyrics(lyricResult.data || []);
      if (!selected && lyricResult.data?.length) { setSelected(lyricResult.data[0].id); setEditedText(lyricResult.data[0].lyrics || ''); }
    }
    if (artistResult.error) setError('Не удалось загрузить артистов: '+artistResult.error.message);
    else setArtists(artistResult.data || []);
    setLoading(false);
  }, [selected]);

  const loadNews = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from('news_posts').select('id,title,body,image_url,published,created_at')
      .order('created_at', { ascending: false });
    if (queryError) setError('Не удалось загрузить публикации: ' + queryError.message);
    else setNews(data || []);
  }, []);

  useEffect(()=>{load();},[load]);
  useEffect(()=>{if(tab==='news') loadNews();},[tab,loadNews]);

  const current = lyrics.find(l=>l.id===selected);
  const resetNewsForm = () => {
    setEditingNews(null); setNewsTitle(''); setNewsBody(''); setNewsImage(''); setNewsPublished(true);
  };
  const editNewsPost = (post) => {
    setEditingNews(post.id); setNewsTitle(post.title || ''); setNewsBody(post.body || '');
    setNewsImage(post.image_url || ''); setNewsPublished(post.published !== false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const saveNewsPost = async (event) => {
    event.preventDefault();
    if (!newsTitle.trim() || !newsBody.trim()) return;
    setBusy(true); setError(''); setMessage('');
    const values = {
      title: newsTitle.trim(), body: newsBody.trim(),
      image_url: newsImage.trim() || null, published: newsPublished
    };
    const result = editingNews
      ? await supabase.from('news_posts').update(values).eq('id', editingNews)
      : await supabase.from('news_posts').insert(values);
    if (result.error) setError('Не удалось сохранить новость: ' + result.error.message);
    else {
      setMessage(newsPublished ? 'Новость опубликована для артистов.' : 'Черновик сохранён.');
      resetNewsForm(); await loadNews();
    }
    setBusy(false);
  };
  const toggleNewsPublished = async (post) => {
    setBusy(true); setError(''); setMessage('');
    const { error: updateError } = await supabase.from('news_posts')
      .update({ published: !post.published }).eq('id', post.id);
    if (updateError) setError('Не удалось изменить публикацию: ' + updateError.message);
    else { setNews(items=>items.map(item=>item.id===post.id?{...item,published:!post.published}:item)); setMessage(!post.published?'Новость опубликована.':'Публикация снята.'); }
    setBusy(false);
  };
  const deleteNewsPost = async (post) => {
    if (!window.confirm('Удалить эту новость без возможности восстановления?')) return;
    setBusy(true); setError(''); setMessage('');
    const { error: deleteError } = await supabase.from('news_posts').delete().eq('id', post.id);
    if (deleteError) setError('Не удалось удалить новость: ' + deleteError.message);
    else { setNews(items=>items.filter(item=>item.id!==post.id)); if(editingNews===post.id) resetNewsForm(); setMessage('Новость удалена.'); }
    setBusy(false);
  };

  const saveText = async () => {
    if (!current) return;
    setBusy(true); setError(''); setMessage('');
    const { error: updateError } = await supabase.from('artist_lyrics').update({lyrics:editedText,updated_at:new Date().toISOString()}).eq('id',current.id);
    if (updateError) setError('Не удалось сохранить текст: '+updateError.message);
    else { setLyrics(old=>old.map(l=>l.id===current.id?{...l,lyrics:editedText}:l)); setMessage('Текст обновлён.'); }
    setBusy(false);
  };
  const deleteText = async () => {
    if (!current || !window.confirm('Удалить текст этой песни?')) return;
    setBusy(true);
    const {error:deleteError}=await supabase.from('artist_lyrics').delete().eq('id',current.id);
    if(deleteError) setError('Не удалось удалить текст: '+deleteError.message);
    else {setLyrics(old=>old.filter(l=>l.id!==current.id));setSelected('');setEditedText('');setMessage('Текст удалён.');}
    setBusy(false);
  };
  const sendNotification = async (event) => {
    event.preventDefault();
    setBusy(true);setError('');setMessage('');
    const {error:sendError}=await supabase.from('artist_notifications').insert({
      user_id:targetUser,title:title.trim(),body:body.trim()||null,notification_type:'admin'
    });
    if(sendError) setError('Не удалось отправить уведомление: '+sendError.message);
    else {setTitle('');setBody('');setMessage('Уведомление отправлено артисту.');}
    setBusy(false);
  };

  return <section className="admin-feature-panel">
    <div className="admin-feature-tabs">
      <button className={tab==='lyrics'?'active':''} onClick={()=>setTab('lyrics')}><FileText size={15}/> Тексты песен</button>
      <button className={tab==='notifications'?'active':''} onClick={()=>setTab('notifications')}><Bell size={15}/> Уведомления</button>
      <button className={tab==='news'?'active':''} onClick={()=>{setTab('news');setMessage('');setError('');}}><Newspaper size={15}/> Новости</button>
    </div>
    {error&&<p className="admin-error" role="alert">{error}</p>}{message&&<p className="artist-success">{message}</p>}
    {tab==='news' ? <div className="admin-news-manager">
      <div className="artist-section-title"><div><h2>{editingNews?'РЕДАКТИРОВАТЬ НОВОСТЬ':'НОВАЯ ПУБЛИКАЦИЯ'}</h2><span>SONORALAB / NEWSROOM</span></div><button className="community-icon-button" onClick={loadNews} aria-label="Обновить новости"><RefreshCw size={15}/></button></div>
      <form className="admin-notification-form" onSubmit={saveNewsPost}>
        <label>Заголовок<input required maxLength={160} value={newsTitle} onChange={e=>setNewsTitle(e.target.value)} placeholder="Например: SonoraLab — новое обновление"/></label>
        <label>Текст новости<textarea required rows={7} maxLength={10000} value={newsBody} onChange={e=>setNewsBody(e.target.value)} placeholder="Расскажи артистам о новостях лейбла..."/></label>
        <label>Ссылка на изображение<input type="url" value={newsImage} onChange={e=>setNewsImage(e.target.value)} placeholder="https://... (необязательно)"/></label>
        <label className="admin-news-publish-toggle"><input type="checkbox" checked={newsPublished} onChange={e=>setNewsPublished(e.target.checked)}/> Опубликовать сразу — новость будет видна артистам</label>
        <div className="admin-actions">
          <button className="button button-dark" disabled={busy||!newsTitle.trim()||!newsBody.trim()}>{busy?'Сохраняем...':editingNews?'Сохранить изменения':'Создать новость'} <Send size={15}/></button>
          {editingNews&&<button type="button" onClick={resetNewsForm}>Отмена</button>}
        </div>
      </form>
      <div className="admin-list-head"><h2>ВСЕ ПУБЛИКАЦИИ</h2><span>{news.length} шт.</span></div>
      {news.length===0?<p className="admin-empty">Публикаций пока нет.</p>:<div className="admin-news-list">
        {news.map(post=><article className="admin-application admin-news-row" key={post.id}>
          <div className="admin-news-row-copy"><b>{post.title}</b><span>{new Date(post.created_at).toLocaleDateString('ru-RU')} · {post.published?'Опубликовано':'Черновик'}</span></div>
          <div className="admin-actions">
            <button type="button" onClick={()=>editNewsPost(post)} disabled={busy}>Изменить</button>
            <button type="button" onClick={()=>toggleNewsPublished(post)} disabled={busy}>{post.published?<><EyeOff size={14}/> Снять</>:<><Eye size={14}/> Опубликовать</>}</button>
            <button type="button" className="admin-reject" onClick={()=>deleteNewsPost(post)} disabled={busy}><Trash2 size={14}/> Удалить</button>
          </div>
        </article>)}
      </div>}
    </div> : loading?<p className="admin-empty">Загружаем...</p>:tab==='lyrics'?<div className="admin-lyrics-layout">
      <div className="admin-lyrics-list"><div className="admin-list-head"><h2>ТЕКСТЫ АРТИСТОВ</h2><button onClick={load}><RefreshCw size={14}/> Обновить</button></div>
        {lyrics.length?lyrics.map(l=><button key={l.id} className={'admin-lyric-choice '+(selected===l.id?'active':'')} onClick={()=>{setSelected(l.id);setEditedText(l.lyrics||'');}}><b>{l.release_submissions?.track_title||'Без названия'}</b><span>{l.release_submissions?.artist_name||'Артист'}</span></button>):<p className="admin-empty">Артисты пока не добавили тексты.</p>}
      </div>
      <div className="admin-lyrics-editor">{current?<><div className="artist-section-title"><h2>{current.release_submissions?.track_title||'Текст песни'}</h2><span>{current.release_submissions?.artist_name||'SONORA ARTIST'}</span></div><textarea rows={18} value={editedText} onChange={e=>setEditedText(e.target.value)}/><div className="admin-actions"><button className="admin-approve" disabled={busy} onClick={saveText}><Save size={15}/> Сохранить</button><button className="admin-reject" disabled={busy} onClick={deleteText}><Trash2 size={15}/> Удалить</button></div></div>:<p className="admin-empty">Выбери текст слева.</p>}</div>
    </div>:<form className="admin-notification-form" onSubmit={sendNotification}>
      <div className="artist-section-title"><h2>НОВОЕ УВЕДОМЛЕНИЕ</h2><span>SONORA CONTROL ROOM</span></div>
      <label>Получатель<select required value={targetUser} onChange={e=>setTargetUser(e.target.value)}><option value="">Выбери артиста</option>{artists.map(a=><option key={a.user_id} value={a.user_id}>{a.artist_name||'Артист'} · {a.user_id.slice(0,8)}</option>)}</select></label>
      <label>Заголовок<input required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Например: Важное объявление"/></label>
      <label>Сообщение<textarea rows={5} maxLength={2000} value={body} onChange={e=>setBody(e.target.value)} placeholder="Текст уведомления..."/></label>
      <button className="button button-dark" disabled={busy||!targetUser||!title.trim()}><Send size={15}/> Отправить уведомление</button>
    </form>}
  </section>;
}
