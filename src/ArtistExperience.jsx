import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import { Bell, Check, CheckCheck, Disc3, FileAudio, Award, BarChart3, Save, RefreshCw, Music2 } from 'lucide-react';

const statusNames = { submitted:'Отправлен', in_review:'На проверке', needs_changes:'Нужны правки', approved:'Одобрен', delivered:'Доставлен', rejected:'Отклонён' };

export default function ArtistExperience({ user, section }) {
  const [releases, setReleases] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [audioUrls, setAudioUrls] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    const [releaseResult, notificationResult, achievementResult] = await Promise.all([
      supabase.from('release_submissions').select('id,track_title,artist_name,genre,release_type,status,created_at,release_date,audio_path').eq('user_id', user.id).order('created_at', { ascending:false }),
      supabase.from('artist_notifications').select('*').eq('user_id', user.id).order('created_at', { ascending:false }).limit(100),
      supabase.from('artist_achievements').select('id,achievement_key,awarded_at,achievement_definitions(title,description,icon)').eq('user_id', user.id).order('awarded_at', { ascending:false })
    ]);
    if (releaseResult.error) setError('Не удалось загрузить дискографию: ' + releaseResult.error.message);
    else {
      const rows = releaseResult.data || [];
      setReleases(rows);
      const signed = await Promise.all(rows.filter(r => r.audio_path).map(async r => {
        const { data } = await supabase.storage.from('sonora-releases').createSignedUrl(r.audio_path, 3600);
        return [r.id, data?.signedUrl || ''];
      }));
      setAudioUrls(Object.fromEntries(signed));
      if (!selectedId && rows.length) setSelectedId(rows[0].id);
    }
    if (notificationResult.error) setError('Не удалось загрузить уведомления: ' + notificationResult.error.message);
    else setNotifications(notificationResult.data || []);
    if (achievementResult.error) setError('Не удалось загрузить достижения: ' + achievementResult.error.message);
    else setAchievements(achievementResult.data || []);
    setLoading(false);
  }, [user.id, selectedId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (section !== 'lyrics' || !selectedId) { setLyrics(''); return; }
    let active = true;
    supabase.from('artist_lyrics').select('lyrics').eq('release_id', selectedId).eq('user_id', user.id).maybeSingle()
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) setError('Не удалось загрузить текст: ' + queryError.message);
        else setLyrics(data?.lyrics || '');
      });
    return () => { active = false; };
  }, [section, selectedId, user.id]);

  const selectedRelease = releases.find(r => r.id === selectedId);
  const unread = notifications.filter(n => !n.is_read).length;
  const monthlyActivity = useMemo(() => Array.from({length:6},(_,index)=>{
    const date = new Date(); date.setDate(1); date.setMonth(date.getMonth()-(5-index));
    const key = date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0');
    return { key, label: date.toLocaleDateString('ru-RU',{month:'short'}).replace('.',''), count: releases.filter(r=>(r.created_at||'').slice(0,7)===key).length };
  }),[releases]);
  const stats = useMemo(() => ({
    total: releases.length,
    delivered: releases.filter(r => r.status === 'delivered').length,
    pending: releases.filter(r => ['submitted','in_review'].includes(r.status)).length,
    approved: releases.filter(r => r.status === 'approved').length,
    rejected: releases.filter(r => r.status === 'rejected').length
  }), [releases]);

  const saveLyrics = async (event) => {
    event.preventDefault();
    if (!selectedRelease) return;
    setSaving(true); setError(''); setNotice('');
    const { error: saveError } = await supabase.from('artist_lyrics').upsert({
      release_id: selectedRelease.id, user_id: user.id, lyrics, updated_at: new Date().toISOString()
    }, { onConflict: 'release_id' });
    if (saveError) setError('Не удалось сохранить текст: ' + saveError.message);
    else setNotice('Текст песни сохранён.');
    setSaving(false);
  };

  const markRead = async (item) => {
    setBusyId(item.id);
    const { error: updateError } = await supabase.from('artist_notifications').update({ is_read:true }).eq('id', item.id).eq('user_id', user.id);
    if (updateError) setError('Не удалось отметить уведомление: ' + updateError.message);
    else setNotifications(old => old.map(n => n.id === item.id ? {...n, is_read:true} : n));
    setBusyId('');
  };

  const markAllRead = async () => {
    setBusyId('all');
    const { error: updateError } = await supabase.from('artist_notifications').update({ is_read:true }).eq('user_id', user.id).eq('is_read', false);
    if (updateError) setError('Не удалось обновить уведомления: ' + updateError.message);
    else setNotifications(old => old.map(n => ({...n, is_read:true})));
    setBusyId('');
  };

  const heading = {
    lyrics:['ТЕКСТЫ ПЕСЕН','LYRICS EDITOR'],
    stats:['СТАТИСТИКА','ARTIST INSIGHTS'],
    notifications:['УВЕДОМЛЕНИЯ','NOTIFICATION CENTER'],
    discography:['МОЯ ДИСКОГРАФИЯ','MY CATALOG'],
    achievements:['МОИ ДОСТИЖЕНИЯ','ARTIST AWARDS']
  }[section];

  return <section className="artist-feature-panel">
    <div className="artist-feature-heading"><div><span className="workspace-kicker">{heading?.[1]}</span><h2>{heading?.[0]}</h2></div><button className="community-icon-button" onClick={load} disabled={loading} aria-label="Обновить"><RefreshCw size={15}/></button></div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {notice && <p className="artist-success"><Check size={15}/>{notice}</p>}
    {loading ? <div className="release-empty">Загружаем данные...</div> : <>
      {section === 'lyrics' && <div className="lyrics-layout">
        <div className="lyrics-release-picker"><label>Выбери песню<select value={selectedId} onChange={e=>setSelectedId(e.target.value)}><option value="">Выбери релиз</option>{releases.map(r=><option key={r.id} value={r.id}>{r.track_title}</option>)}</select></label>
          {selectedRelease && <div className="lyrics-selected"><Disc3 size={22}/><b>{selectedRelease.track_title}</b><span>{statusNames[selectedRelease.status] || selectedRelease.status}</span></div>}
        </div>
        {selectedRelease ? <form className="lyrics-editor" onSubmit={saveLyrics}><label>Текст песни<textarea value={lyrics} onChange={e=>setLyrics(e.target.value)} rows={16} maxLength={30000} placeholder={'Куплет 1…\n\nПрипев…\n\nКуплет 2…'}/></label><div className="lyrics-editor-footer"><span>{lyrics.length.toLocaleString('ru-RU')} / 30 000 символов</span><button className="button button-dark" disabled={saving}><Save size={15}/>{saving?'Сохраняем...':'Сохранить текст'}</button></div></form> : <div className="release-empty"><Music2 size={25}/><b>СНАЧАЛА ОТПРАВЬ РЕЛИЗ</b><span>Тексты можно добавлять к песням из твоего каталога.</span></div>}
      </div>}
      {section === 'stats' && <><div className="artist-metric-grid"><div><Disc3/><span>Всего релизов</span><b>{stats.total}</b></div><div><Check/><span>Доставлено</span><b>{stats.delivered}</b></div><div><BarChart3/><span>На рассмотрении</span><b>{stats.pending}</b></div><div><Award/><span>Одобрено</span><b>{stats.approved}</b></div></div><p className="feature-disclaimer">Статистика отражает данные каталога SonoraLab, а не прослушивания на стриминговых площадках. Данные о стримах появятся только при подключении источника аналитики.</p><div className="artist-activity-chart"><div className="artist-activity-chart-head"><b>АКТИВНОСТЬ ЗА 6 МЕСЯЦЕВ</b><span>Новые отправки релизов</span></div><div className="artist-activity-bars">{monthlyActivity.map(m=><div className="artist-activity-column" key={m.key}><span>{m.count}</span><i style={{height:(Math.max(...monthlyActivity.map(x=>x.count),1)===0?0:Math.max(7,m.count/Math.max(...monthlyActivity.map(x=>x.count),1)*100))+'%'}}/><small>{m.label}</small></div>)}</div></div><div className="feature-status-list">{Object.entries(statusNames).map(([key,label])=>{const count=releases.filter(r=>r.status===key).length;return <div key={key}><span>{label}</span><b>{count}</b><i style={{width:(stats.total ? count/stats.total*100 : 0)+'%'}}/></div>})}</div></>}
      {section === 'notifications' && <><div className="notifications-toolbar"><span><Bell size={15}/> {unread} непрочитанных</span><button onClick={markAllRead} disabled={!unread || busyId==='all'}><CheckCheck size={15}/> Прочитать все</button></div>{notifications.length ? <div className="artist-notification-list">{notifications.map(n=><article className={'artist-notification '+(!n.is_read?'unread':'')} key={n.id}><span className="notification-mark"><Bell size={16}/></span><div><b>{n.title}</b><p>{n.body}</p><time>{new Date(n.created_at).toLocaleString('ru-RU')}</time></div>{!n.is_read && <button onClick={()=>markRead(n)} disabled={busyId===n.id} aria-label="Отметить прочитанным"><Check size={16}/></button>}</article>)}</div> : <div className="release-empty"><Bell size={25}/><b>ПОКА НЕТ УВЕДОМЛЕНИЙ</b><span>Здесь появятся новости о твоих релизах и сообщениях лейбла.</span></div>}</>}
      {section === 'discography' && <>{releases.length ? <div className="discography-grid">{releases.map(r=><article className="discography-card" key={r.id}><div className="discography-art"><Disc3 size={30}/></div><div><b>{r.track_title}</b><span>{r.release_type==='single'?'Сингл':r.release_type==='ep'?'EP':'Альбом'} · {r.genre || 'Жанр не указан'}</span><small>{statusNames[r.status] || r.status} · {new Date(r.created_at).toLocaleDateString('ru-RU')}</small></div>{audioUrls[r.id] && <audio controls preload="none" src={audioUrls[r.id]}/>}</article>)}</div> : <div className="release-empty"><Disc3 size={25}/><b>КАТАЛОГ ПОКА ПУСТ</b><span>Отправленные релизы появятся здесь.</span></div>}</>}
      {section === 'achievements' && <div className="achievement-grid">{achievements.length ? achievements.map(a=><article className="achievement-card" key={a.id}><span className="achievement-icon"><Award size={25}/></span><div><b>{a.achievement_definitions?.title || a.achievement_key}</b><p>{a.achievement_definitions?.description || 'Достижение SonoraLab'}</p><small>Получено {new Date(a.awarded_at).toLocaleDateString('ru-RU')}</small></div></article>) : <div className="release-empty"><Award size={25}/><b>ТВОЯ КОЛЛЕКЦИЯ НАЧИНАЕТСЯ ЗДЕСЬ</b><span>Достижения будут появляться по мере активности в лейбле.</span></div>}</div>}
    </>}
  </section>;
}
