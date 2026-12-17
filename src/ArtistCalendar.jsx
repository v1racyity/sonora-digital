import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';
import { CalendarDays, ChevronLeft, ChevronRight, Disc3, RefreshCw } from 'lucide-react';

const monthNames = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const statusNames = { submitted:'Отправлен', in_review:'На проверке', needs_changes:'Нужны правки', approved:'Одобрен', delivered:'Доставлен', rejected:'Отклонён' };
const keyOf = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');

export default function ArtistCalendar({ user }) {
  const [rows,setRows] = useState([]);
  const [cursor,setCursor] = useState(() => new Date(new Date().getFullYear(),new Date().getMonth(),1));
  const [selected,setSelected] = useState(keyOf(new Date()));
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    const {data,error:queryError} = await supabase.from('release_submissions')
      .select('id,track_title,release_type,genre,status,release_date,created_at,admin_comment')
      .eq('user_id',user.id).order('release_date',{ascending:true});
    if(queryError) setError('Не удалось загрузить календарь: '+queryError.message);
    else setRows(data || []);
    setLoading(false);
  },[user.id]);

  useEffect(()=>{load();},[load]);

  const dated = useMemo(()=>rows.filter(r=>r.release_date),[rows]);
  const byDate = useMemo(()=>dated.reduce((acc,r)=>{(acc[r.release_date] ||= []).push(r);return acc;},{}),[dated]);
  const firstDay = new Date(cursor.getFullYear(),cursor.getMonth(),1);
  const offset = (firstDay.getDay()+6)%7;
  const days = new Date(cursor.getFullYear(),cursor.getMonth()+1,0).getDate();
  const cells = [...Array(offset).fill(null),...Array.from({length:days},(_,i)=>i+1)];
  while(cells.length%7) cells.push(null);
  const chosen = byDate[selected] || [];
  const upcoming = dated.filter(r=>r.release_date>=keyOf(new Date()) && !['rejected'].includes(r.status)).sort((a,b)=>a.release_date.localeCompare(b.release_date)).slice(0,6);

  return <section className="artist-calendar-panel">
    <div className="artist-feature-heading"><div><span className="workspace-kicker">RELEASE PLANNER</span><h2>КАЛЕНДАРЬ РЕЛИЗОВ</h2><p>Планируй даты выхода и следи за ближайшими релизами.</p></div><button className="community-icon-button" onClick={load} disabled={loading} aria-label="Обновить"><RefreshCw size={15}/></button></div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <div className="artist-calendar-layout">
      <div className="artist-calendar-month">
        <div className="artist-calendar-toolbar"><div><span>ПЛАНИРОВАНИЕ</span><h3>{monthNames[cursor.getMonth()]} {cursor.getFullYear()}</h3></div><div><button onClick={()=>setCursor(new Date(cursor.getFullYear(),cursor.getMonth()-1,1))} aria-label="Предыдущий месяц"><ChevronLeft size={18}/></button><button onClick={()=>setCursor(new Date(cursor.getFullYear(),cursor.getMonth()+1,1))} aria-label="Следующий месяц"><ChevronRight size={18}/></button></div></div>
        <div className="artist-calendar-grid">{['ПН','ВТ','СР','ЧТ','ПТ','СБ','ВС'].map(d=><span className="artist-calendar-weekday" key={d}>{d}</span>)}
          {cells.map((day,i)=>{if(!day)return <span className="artist-calendar-blank" key={'blank-'+i}/>;const date=keyOf(new Date(cursor.getFullYear(),cursor.getMonth(),day));const count=(byDate[date]||[]).length;return <button key={date} className={'artist-calendar-day '+(selected===date?'selected ':'')+(date===keyOf(new Date())?'today':'')} onClick={()=>setSelected(date)}><span>{day}</span>{count>0&&<i>{count>3?'3+':count}</i>}</button>;})}
        </div>
        <div className="artist-calendar-legend"><span><i/> Запланированная дата</span><span>Выбери день, чтобы увидеть релизы</span></div>
      </div>
      <aside className="artist-calendar-side"><span className="workspace-kicker">SELECTED DATE</span><h3>{new Date(selected+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'})}</h3>
        {loading?<p className="artist-calendar-empty">Загружаем…</p>:chosen.length?chosen.map(r=><article className="artist-calendar-release" key={r.id}><span className="artist-calendar-release-icon"><Disc3 size={18}/></span><div><b>{r.track_title}</b><small>{r.release_type==='single'?'Сингл':r.release_type==='ep'?'EP':'Альбом'} · {r.genre||'Жанр не указан'}</small><em>{statusNames[r.status]||r.status}</em>{r.admin_comment&&<small>{r.admin_comment}</small>}</div></article>):<p className="artist-calendar-empty">На эту дату релизов нет.</p>}
      </aside>
    </div>
    <div className="artist-calendar-upcoming"><div className="artist-calendar-toolbar"><div><span>COMING UP</span><h3>БЛИЖАЙШИЕ РЕЛИЗЫ</h3></div></div>
      {upcoming.length?upcoming.map(r=><div className="artist-calendar-upcoming-row" key={r.id}><div><b>{r.track_title}</b><span>{statusNames[r.status]||r.status}</span></div><time>{new Date(r.release_date+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'})}</time></div>):<p className="artist-calendar-empty">Пока нет запланированных дат. Добавь дату при отправке релиза.</p>}
    </div>
  </section>;
}
