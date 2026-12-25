import { useState } from 'react';
import { ArrowRight, ArrowUpRight, AudioLines, CircleCheck, FileCheck2, ShieldCheck, Sparkles } from 'lucide-react';

const genres = ['Pop','Hip-Hop / Rap','Electronic','Indie / Alternative','Rock','R&B / Soul','Dance / Club','Experimental','Другое'];

export default function ApplyPage({ form, update, sent, submit, submitting, submitError, go }) {
  const [rights, setRights] = useState(false);
  const field = (key,label,placeholder,props={}) => <label className="sl-apply-field"><span>{label}{props.optional?<small>НЕОБЯЗАТЕЛЬНО</small>:<small>*</small>}</span>{props.select
    ? <select value={form[key]||''} onChange={e=>update(key,e.target.value)} required><option value="">Выбери жанр</option>{genres.map(g=><option key={g} value={g}>{g}</option>)}</select>
    : props.area
      ? <textarea rows={3} value={form[key]||''} onChange={e=>update(key,e.target.value)} placeholder={placeholder}/>
      : <input type={props.email?'email':'text'} value={form[key]||''} onChange={e=>update(key,e.target.value)} placeholder={placeholder} required={!props.optional}/>
  }</label>;

  if (sent) return <main className="sl-apply"><section className="sl-apply-success"><div className="sl-apply-success-icon"><CircleCheck size={34}/></div><span className="sl-apply-overline">SONORALAB / APPLICATION RECEIVED</span><h1>ТВОЯ ИСТОРИЯ<br/><em>НАЧИНАЕТСЯ.</em></h1><p>Заявка успешно отправлена! Команда SonoraLab рассмотрит её и свяжется с тобой по указанной электронной почте.</p><div className="sl-apply-success-note"><ShieldCheck size={18}/> Спасибо, что доверяешь нам свою музыку.</div><button onClick={()=>go('home')}>Вернуться на главную <ArrowRight size={17}/></button></section></main>;

  return <main className="sl-apply sl-apply-simple">
    <section className="sl-apply-hero"><div className="sl-apply-hero-inner"><div className="sl-apply-overline"><span/> SONORALAB / ARTIST APPLICATION</div><div className="sl-apply-hero-row"><div><h1>ТВОЯ МУЗЫКА.<br/><em>ТВОЙ СЛЕДУЮЩИЙ ШАГ.</em></h1><p>Приём заявок открыт! Заполни короткую анкету — это займёт около минуты.</p></div><div className="sl-apply-hero-symbol"><AudioLines size={52}/><span>MAKE<br/>YOUR<br/>SOUND.</span></div></div><div className="sl-apply-meta"><span><Sparkles size={15}/> 3 ОБЯЗАТЕЛЬНЫХ ПОЛЯ + ПОДТВЕРЖДЕНИЕ</span><span><ShieldCheck size={15}/> БЕСПЛАТНАЯ ПОДАЧА</span></div></div></section>
    <div className="sl-apply-simple-wrap"><form className="sl-apply-form sl-apply-simple-form" onSubmit={submit}>
      <div className="sl-apply-form-head"><div><span>ARTIST APPLICATION / 01</span><h2>Давай знакомиться!</h2><p>Нам нужно совсем немного информации, чтобы узнать тебя и связаться с тобой.</p></div><div className="sl-apply-progress"><b>1 / 1</b><div><i style={{width:'100%'}}/></div></div></div>
      <div className="sl-apply-fields"><div className="sl-apply-field-grid">{field('artist','Сценическое имя','Как тебя знают слушатели')}{field('email','Электронная почта','name@email.com',{email:true})}</div>{field('genre','Основной жанр','',{select:true})}
        <div className="sl-apply-optional-title">ЕЩЁ НЕМНОГО О ТЕБЕ <span>ПО ЖЕЛАНИЮ</span></div>
        {field('links','Ссылка на твою музыку','Spotify, YouTube, SoundCloud, демо или соцсеть',{optional:true})}
        {field('about','Пара слов о себе','Расскажи о себе и своём музыкальном проекте — можно совсем коротко.',{optional:true,area:true})}
      </div>
      <div className="sl-apply-rights sl-apply-rights-simple"><div className="sl-apply-rights-icon"><FileCheck2 size={20}/></div><div><b>ПОДТВЕРЖДЕНИЕ ПРАВ</b><p>Подтверди, что у тебя есть права или разрешения на музыку и материалы, которые ты предлагаешь к выпуску.</p><label className="sl-apply-check"><input type="checkbox" checked={rights} onChange={e=>{setRights(e.target.checked);update('rights_confirmation',e.target.checked?'Подтверждаю наличие необходимых прав и разрешений на предоставленные материалы.':'')}}/><span>Подтверждаю, что имею необходимые права и разрешения.</span></label></div></div>
      {submitError&&<p className="sl-apply-error" role="alert">{submitError}</p>}
      <div className="sl-apply-actions"><span className="sl-apply-required">Поля со * обязательны</span><button type="submit" className="sl-apply-next" disabled={!String(form.artist||'').trim()||!String(form.email||'').trim()||!String(form.genre||'').trim()||!rights||submitting}>{submitting?'Отправляем…':'Отправить заявку'} <ArrowUpRight size={17}/></button></div>
      <p className="sl-apply-simple-footnote">Отправка заявки бесплатна и не гарантирует автоматическое принятие в лейбл. Мы свяжемся с тобой после рассмотрения.</p>
    </form></div>
    <div className="sl-apply-bottom"><span>SONORALAB — INDEPENDENT MUSIC ECOSYSTEM</span><span>THANK YOU FOR SHARING YOUR SOUND.</span></div>
  </main>;
}
