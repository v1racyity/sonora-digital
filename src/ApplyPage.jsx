import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, AudioLines, Check, ChevronRight, CircleCheck, FileAudio, FileCheck2, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';

const genres = ['Pop','Hip-Hop / Rap','Electronic','Indie / Alternative','Rock','R&B / Soul','Dance / Club','Experimental','Другое'];

export default function ApplyPage({ form, update, sent, submit, submitting, submitError, go, applicationsClosed = false }) {
  const [rights, setRights] = useState(false);
  const [step, setStep] = useState(0);
  const [countdownNow, setCountdownNow] = useState(() => Date.now());
  useEffect(() => {
    if (!applicationsClosed) return undefined;
    const timer = window.setInterval(() => setCountdownNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [applicationsClosed]);
  const reopeningAt = new Date(2026, 11, 28, 0, 0, 0).getTime();
  const remaining = Math.max(0, reopeningAt - countdownNow);
  const countdownParts = [
    { value: Math.floor(remaining / 86400000), label: 'ДНЕЙ' },
    { value: Math.floor((remaining % 86400000) / 3600000), label: 'ЧАСОВ' },
    { value: Math.floor((remaining % 3600000) / 60000), label: 'МИНУТ' },
    { value: Math.floor((remaining % 60000) / 1000), label: 'СЕКУНД' }
  ];
  const sections = [
    { number:'01', name:'О тебе', hint:'Артистический профиль' },
    { number:'02', name:'Твоя музыка', hint:'Звучание и опыт' },
    { number:'03', name:'Сотрудничество', hint:'Цели и права' }
  ];
  const required = step===0 ? ['artist','email','country','city','genre'] : step===1 ? ['links','about','music_experience','audience_and_platforms'] : ['collaboration_goals'];
  const canContinue = required.every(k => String(form[k]||'').trim().length>0) && (step!==2 || rights);
  const field = (key,label,placeholder,opts={}) => <label className="sl-apply-field"><span>{label}{opts.optional && <small>НЕОБЯЗАТЕЛЬНО</small>}</span>{opts.select ? <select required={!opts.optional} value={form[key]} onChange={e=>update(key,e.target.value)}><option value="">Выбери направление</option>{genres.map(g=><option key={g}>{g}</option>)}</select> : opts.area ? <textarea required={!opts.optional} rows={opts.rows||4} value={form[key]} onChange={e=>update(key,e.target.value)} placeholder={placeholder}/> : <input required={!opts.optional} type={opts.email?'email':'text'} value={form[key]} onChange={e=>update(key,e.target.value)} placeholder={placeholder}/>}</label>;
  if (applicationsClosed) return <main className="sl-apply">
    <section className="sl-apply-hero"><div className="sl-apply-hero-inner"><div className="sl-apply-overline"><span/> SONORALAB / ARTIST APPLICATION</div><div className="sl-apply-hero-row"><div><h1>МЫ СКОРО<br/><em>ВЕРНЁМСЯ.</em></h1><p>Спасибо за интерес к SonoraLab. Сейчас приём новых заявок временно приостановлен.</p></div><div className="sl-apply-hero-symbol"><AudioLines size={52}/><span>MAKE<br/>YOUR<br/>SOUND.</span></div></div></div></section>
    <div className="sl-apply-closed-wrap"><div className="sl-apply-closed-card"><div className="sl-apply-closed-icon"><LockKeyhole size={25}/></div><span className="sl-apply-overline">APPLICATIONS TEMPORARILY CLOSED</span><h2>ПРИЁМ ЗАЯВОК<br/><em>ПРИОСТАНОВЛЕН.</em></h2><p>Мы временно не принимаем новые анкеты артистов. Приём заявок возобновится <strong>28 декабря 2026 года</strong>.</p><div className="sl-apply-closed-date"><span>ВОЗОБНОВЛЕНИЕ ПРИЁМА</span><b>28.12.2026</b></div><div className="sl-apply-countdown" aria-live="polite"><span className="sl-apply-countdown-title">{remaining > 0 ? 'ДО ОТКРЫТИЯ ПРИЁМА ОСТАЛОСЬ' : 'ПРИЁМ ЗАЯВОК ВОЗОБНОВЛЯЕТСЯ СЕГОДНЯ'}</span><div className="sl-apply-countdown-grid">{countdownParts.map((part) => <div className="sl-apply-countdown-unit" key={part.label}><b>{String(part.value).padStart(2,'0')}</b><span>{part.label}</span></div>)}</div></div><p className="sl-apply-closed-note">Если ты уже отправил заявку, повторно подавать её не нужно — она остаётся на рассмотрении.</p><button type="button" onClick={()=>go('home')}>Вернуться на главную <ArrowRight size={17}/></button></div></div>
    <div className="sl-apply-bottom"><span>SONORALAB — INDEPENDENT MUSIC ECOSYSTEM</span><span>THANK YOU FOR SHARING YOUR SOUND.</span></div>
  </main>;
  if (sent) return <main className="sl-apply"><section className="sl-apply-success"><div className="sl-apply-success-icon"><CircleCheck size={34}/></div><span className="sl-apply-overline">SONORALAB / APPLICATION RECEIVED</span><h1>ТВОЯ ИСТОРИЯ<br/><em>НАЧИНАЕТСЯ.</em></h1><p>Заявка успешно отправлена. Команда SonoraLab изучит информацию и свяжется с тобой по указанной электронной почте.</p><div className="sl-apply-success-note"><ShieldCheck size={18}/> Спасибо, что доверяешь нам свою музыку.</div><button onClick={()=>go('home')}>Вернуться на главную <ArrowRight size={17}/></button></section></main>;
  return <main className="sl-apply">
    <section className="sl-apply-hero"><div className="sl-apply-hero-inner"><div className="sl-apply-overline"><span/> SONORALAB / ARTIST APPLICATION</div><div className="sl-apply-hero-row"><div><h1>ТВОЙ СЛЕДУЮЩИЙ<br/><em>ШАГ В МУЗЫКЕ.</em></h1><p>Расскажи о себе. Покажи своё звучание. Давай узнаем, что мы можем создать вместе.</p></div><div className="sl-apply-hero-symbol"><AudioLines size={52}/><span>MAKE<br/>YOUR<br/>SOUND.</span></div></div><div className="sl-apply-meta"><span><FileAudio size={15}/> АНКЕТА АРТИСТА</span><span><LockKeyhole size={15}/> КОНФИДЕНЦИАЛЬНО</span><span>3 ЭТАПА · 3–5 МИНУТ</span></div></div></section>
    <div className="sl-apply-workspace">
      <aside className="sl-apply-aside"><div className="sl-apply-aside-top"><span>APPLICATION FLOW</span><span>0{step+1} / 03</span></div><div className="sl-apply-steps">{sections.map((s,i)=><button type="button" key={s.number} className={i===step?'active':i<step?'done':''} onClick={()=>i<step&&setStep(i)}><span className="sl-apply-step-number">{i<step?<Check size={15}/>:s.number}</span><span><b>{s.name}</b><small>{s.hint}</small></span><ChevronRight size={16}/></button>)}</div><div className="sl-apply-aside-message"><Sparkles size={20}/><h3>НЕ НУЖНО<br/>БЫТЬ ИДЕАЛЬНЫМ.</h3><p>Нам важно услышать твой настоящий голос, понять направление и увидеть потенциал проекта.</p></div><div className="sl-apply-privacy"><ShieldCheck size={17}/><span>Данные используются только для рассмотрения заявки и связи с тобой.</span></div></aside>
      <form className="sl-apply-form" onSubmit={submit}>
        <div className="sl-apply-form-head"><div><span>ШАГ 0{step+1} / 03</span><h2>{['Сначала познакомимся.','Теперь о твоей музыке.','Поговорим о будущем.'][step]}</h2><p>{['Базовая информация, чтобы мы знали, с кем связываемся.','Поделись своим звучанием, опытом и площадками.','Расскажи, чего ждёшь от сотрудничества, и подтверди права на материалы.'][step]}</p></div><div className="sl-apply-progress"><b>{Math.round(((step+1)/3)*100)}%</b><div><i style={{width:((step+1)/3*100)+'%'}}/></div></div></div>
        {step===0 && <div className="sl-apply-fields"><div className="sl-apply-field-grid">{field('artist','Сценическое имя','Например, draxity')}{field('email','Электронная почта','name@email.com',{email:true})}{field('country','Страна','Где ты живёшь?')}{field('city','Город','Твой город')}</div>{field('genre','Основной жанр','',{select:true})}<div className="sl-apply-tip"><Sparkles size={16}/> Укажи актуальные данные — по ним команда сможет связаться с тобой.</div></div>}
        {step===1 && <div className="sl-apply-fields">{field('links','Ссылки на музыку','Добавь 1–3 ссылки на лучшие треки, демо или релизы')}{field('about','Твой артистический проект','Кто ты как артист? Как звучит твоя музыка? Что отличает твой проект?',{area:true,rows:4})}{field('music_experience','Музыкальный опыт','Расскажи о релизах, выступлениях, сотрудничествах и опыте работы в индустрии.',{area:true,rows:4})}{field('audience_and_platforms','Аудитория и площадки','Ссылки на соцсети и профили на музыкальных площадках. По возможности — статистика слушателей и подписчиков.',{area:true,rows:4})}</div>}
        {step===2 && <div className="sl-apply-fields">{field('collaboration_goals','Почему SonoraLab?','Какие у тебя цели на ближайшие 6–12 месяцев? Какого сотрудничества ты ожидаешь?',{area:true,rows:5})}<div className="sl-apply-rights"><div className="sl-apply-rights-icon"><FileCheck2 size={21}/></div><div><b>ПРАВА НА МУЗЫКУ И МАТЕРИАЛЫ</b><p>Подтверди, что у тебя есть необходимые права и разрешения на все материалы, которые ты отправляешь для рассмотрения: музыку, биты, семплы, вокал и обложки. Если используешь сторонние биты или семплы, у тебя должна быть лицензия или разрешение, допускающее коммерческий релиз и дистрибуцию.</p><label className="sl-apply-check"><input type="checkbox" checked={rights} onChange={e=>{setRights(e.target.checked);update('rights_confirmation',e.target.checked?'Подтверждение прав: заявитель имеет необходимые права и разрешения на все предоставленные материалы и предоставит подтверждение лицензии по запросу.':'')}}/><span>Я подтверждаю, что имею необходимые права и разрешения на материалы и предоставлю подтверждение лицензии по запросу.</span></label></div></div><div className="sl-apply-tip"><LockKeyhole size={16}/> Заявки с неурегулированными правами на биты, семплы или другие материалы не смогут пройти согласование до решения вопроса.</div></div>}
        {submitError && <p className="sl-apply-error" role="alert">{submitError}</p>}
        <div className="sl-apply-actions">{step>0?<button type="button" className="sl-apply-back" onClick={()=>setStep(step-1)}>Назад</button>:<span className="sl-apply-required">* Обязательные поля</span>}{step<2?<button type="button" className="sl-apply-next" disabled={!canContinue} onClick={()=>setStep(step+1)}>Продолжить <ArrowRight size={17}/></button>:<button type="submit" className="sl-apply-next" disabled={!canContinue||submitting}>{submitting?'Отправляем…':'Отправить заявку'} <ArrowUpRight size={17}/></button>}</div>
      </form>
    </div>
    <div className="sl-apply-bottom"><span>SONORALAB — INDEPENDENT MUSIC ECOSYSTEM</span><span>THANK YOU FOR SHARING YOUR SOUND.</span></div>
  </main>;
}
