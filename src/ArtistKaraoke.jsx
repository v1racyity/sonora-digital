import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './supabase.js';
import { AudioLines, Check, ChevronDown, CirclePlay, Download, FileAudio, FileText, Pause, RotateCcw, SkipBack, SkipForward, Upload, WandSparkles } from 'lucide-react';

const formatClock = (value) => {
  const seconds = Math.max(0, Number(value) || 0);
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
};
const formatTTMLTime = (value) => {
  const ms = Math.max(0, Math.round((Number(value) || 0) * 1000));
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = ms % 1000;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
};
const parseTime = (value) => {
  const match = String(value || '').match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number((match[4] || '0').padEnd(3, '0')) / 1000;
};

export default function ArtistKaraoke({ user, profile }) {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState(profile?.artist_name || '');
  const [lyrics, setLyrics] = useState('');
  const [audioFile, setAudioFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [times, setTimes] = useState([]);
  const [activeLine, setActiveLine] = useState(0);
  const [selectedLine, setSelectedLine] = useState(-1);
  const [mode, setMode] = useState('edit');
  const [rate, setRate] = useState('1');
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [importName, setImportName] = useState('');
  const [notice, setNotice] = useState('');
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [savingProject, setSavingProject] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [audioPath, setAudioPath] = useState('');
  const audioRef = useRef(null);
  const linesRef = useRef(null);
  const lineItems = useMemo(() => lyrics.split(/\r?\n/).map((line) => line.trim()).filter(Boolean), [lyrics]);
  const syncedCount = times.filter((time) => time !== null && time !== undefined).length;

  const loadProjects = async () => {
    if (!user?.id) return;
    setProjectsLoading(true);
    const { data, error } = await supabase.from('karaoke_projects')
      .select('id,title,artist,lyrics,line_times,audio_path,duration_seconds,updated_at')
      .eq('user_id', user.id).order('updated_at', { ascending: false });
    if (error) setNotice('Не удалось загрузить сохранённые проекты: ' + error.message);
    else setProjects(data || []);
    setProjectsLoading(false);
  };

  useEffect(() => { loadProjects(); }, [user?.id]);

  const saveProject = async () => {
    if (!user?.id) return setNotice('Войди в кабинет артиста, чтобы сохранять проекты.');
    if (!title.trim() || !artist.trim() || !lineItems.length) return setNotice('Заполни название, имя артиста и текст песни.');
    if (!audioFile && !audioPath) return setNotice('Добавь WAV-аудиофайл перед сохранением.');
    setSavingProject(true);
    setNotice('');
    const id = selectedProjectId || crypto.randomUUID();
    let path = audioPath;
    try {
      if (audioFile) {
        path = user.id + '/' + id + '.wav';
        const { error: uploadError } = await supabase.storage.from('sonora-karaoke')
          .upload(path, audioFile, { upsert: true, contentType: 'audio/wav' });
        if (uploadError) throw uploadError;
      }
      const { data, error } = await supabase.from('karaoke_projects').upsert({
        id, user_id: user.id, title: title.trim(), artist: artist.trim(),
        lyrics, line_times: times, audio_path: path, duration_seconds: duration,
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' }).select('id,title,artist,lyrics,line_times,audio_path,duration_seconds,updated_at').single();
      if (error) throw error;
      setSelectedProjectId(data.id);
      setAudioPath(data.audio_path);
      setAudioFile(null);
      setProjects((old) => [data, ...old.filter((item) => item.id !== data.id)]);
      setNotice('Проект сохранён в твоём кабинете SonoraLab.');
    } catch (error) {
      setNotice('Не удалось сохранить проект: ' + (error.message || 'ошибка Supabase'));
    } finally { setSavingProject(false); }
  };

  const openProject = async (project) => {
    setNotice('Загружаем проект…');
    try {
      const { data, error } = await supabase.storage.from('sonora-karaoke').createSignedUrl(project.audio_path, 3600);
      if (error) throw error;
      const response = await fetch(data.signedUrl);
      if (!response.ok) throw new Error('Не удалось скачать аудио.');
      const blob = await response.blob();
      setTitle(project.title); setArtist(project.artist); setLyrics(project.lyrics || '');
      setTimes(Array.isArray(project.line_times) ? project.line_times : []);
      setDuration(Number(project.duration_seconds) || 0);
      setAudioFile(new File([blob], project.title.replace(/[^\\p{L}\\p{N}_-]+/gu, '-') + '.wav', { type: 'audio/wav' }));
      setAudioPath(project.audio_path); setSelectedProjectId(project.id);
      setActiveLine(0); setSelectedLine(-1); setCurrentTime(0); setMode('edit');
      setNotice('Проект открыт.');
    } catch (error) { setNotice('Не удалось открыть проект: ' + (error.message || 'ошибка загрузки')); }
  };

  const deleteProject = async (project) => {
    if (!window.confirm('Удалить проект «' + project.title + '»?')) return;
    const { error } = await supabase.from('karaoke_projects').delete().eq('id', project.id).eq('user_id', user.id);
    if (error) return setNotice('Не удалось удалить проект: ' + error.message);
    await supabase.storage.from('sonora-karaoke').remove([project.audio_path]);
    setProjects((old) => old.filter((item) => item.id !== project.id));
    if (selectedProjectId === project.id) { setSelectedProjectId(null); setAudioPath(''); }
    setNotice('Проект удалён.');
  };

  useEffect(() => {
    if (!audioFile) { setAudioUrl(''); return undefined; }
    const url = URL.createObjectURL(audioFile);
    setAudioUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [audioFile]);

  useEffect(() => {
    setTimes((old) => lineItems.map((_, index) => old[index] ?? null));
    setActiveLine((old) => Math.min(old, Math.max(0, lineItems.length - 1)));
  }, [lineItems.length]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.code !== 'Space' || event.repeat || mode !== 'edit' || !audioRef.current || !lineItems.length) return;
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (['input', 'textarea', 'select', 'button'].includes(tag)) return;
      event.preventDefault();
      markLine();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    if (selectedLine < 0) return;
    linesRef.current?.querySelector(`[data-line="${selectedLine}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selectedLine, activeLine]);

  const markLine = () => {
    const audio = audioRef.current;
    if (!audio || activeLine >= lineItems.length) return;
    setTimes((old) => lineItems.map((_, index) => index === activeLine ? audio.currentTime : (old[index] ?? null)));
    setSelectedLine(activeLine);
    setActiveLine((value) => Math.min(value + 1, lineItems.length));
  };

  const selectLine = (index) => { setSelectedLine(index); setActiveLine(index); };
  const resetAll = () => { setTimes(lineItems.map(() => null)); setActiveLine(0); setSelectedLine(-1); };
  const resetLine = () => {
    const index = selectedLine >= 0 ? selectedLine : Math.min(activeLine, Math.max(0, lineItems.length - 1));
    if (!lineItems.length) return;
    setTimes((old) => old.map((value, i) => i === index ? null : value));
    setSelectedLine(index); setActiveLine(index);
  };
  const seek = (amount) => {
    if (audioRef.current) audioRef.current.currentTime = Math.max(0, Math.min(duration || Infinity, audioRef.current.currentTime + amount));
  };
  const startSync = () => {
    if (!audioFile) return setNotice('Добавь WAV-аудиофайл.');
    if (!title.trim() || !artist.trim() || !lineItems.length) return setNotice('Заполни название, имя артиста и текст песни.');
    setTimes(lineItems.map(() => null)); setActiveLine(0); setSelectedLine(-1); setSelectedProjectId(null); setAudioPath(''); setMode('edit'); setNotice('');
    if (audioRef.current) { audioRef.current.currentTime = 0; audioRef.current.pause(); }
  };
  const exportTTML = () => {
    if (!lineItems.length || syncedCount !== lineItems.length) return setNotice('Поставь таймкод для каждой строки перед экспортом.');
    const end = duration > 0 ? duration : Math.max(...times) + 3;
    const paragraphs = lineItems.map((line, index) => `      <p begin="${formatTTMLTime(times[index])}" end="${formatTTMLTime(index + 1 < times.length ? times[index + 1] : end)}">${line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`).join('\n');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<tt xmlns="http://www.w3.org/ns/ttml"><head><metadata><title>${title.replace(/[<&]/g, '')}</title><creator>${artist.replace(/[<&]/g, '')}</creator></metadata></head><body><div>\n${paragraphs}\n</div></body></tt>`;
    const blob = new Blob([xml], { type: 'application/ttml+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = `${(title || 'sonora-karaoke').replace(/[^\p{L}\p{N}_-]+/gu, '-')}.ttml`; link.click();
    URL.revokeObjectURL(url); setNotice('TTML-файл подготовлен и скачан.');
  };
  const importTTML = async (file) => {
    if (!file) return;
    try {
      const source = await file.text();
      const doc = new DOMParser().parseFromString(source, 'application/xml');
      if (doc.querySelector('parsererror')) throw new Error('invalid');
      const paragraphs = [...doc.querySelectorAll('p')].map((node) => ({ text: node.textContent || '', time: parseTime(node.getAttribute('begin')) })).filter((item) => item.text.trim());
      if (!paragraphs.length) throw new Error('empty');
      setLyrics(paragraphs.map((item) => item.text).join('\n'));
      setTimes(paragraphs.map((item) => item.time));
      setActiveLine(0); setSelectedLine(-1); setImportName(file.name); setNotice('TTML-текст и таймкоды загружены.');
    } catch { setNotice('Не удалось прочитать TTML. Проверь файл и попробуй ещё раз.'); }
  };

  return <section className="sonora-karaoke">
    <div className="karaoke-heading"><div><span className="karaoke-eyebrow"><AudioLines size={15}/> SONORALAB / CREATOR TOOLS</span><h2>KARAOKE <em>STUDIO.</em></h2><p>Создавай синхронизированные тексты песен и готовь TTML-файлы для музыкальных площадок.</p></div><span className="karaoke-stamp">SONORA<br/>STUDIO / 01</span></div>
    <div className="karaoke-saved-projects">
      <div className="karaoke-card-heading"><span>МОИ ПРОЕКТЫ</span><span>{projects.length} СОХРАНЕНО</span></div>
      {projectsLoading ? <p>Загружаем проекты…</p> : projects.length === 0 ? <p>Пока нет сохранённых проектов. Создай первый и нажми «Сохранить проект».</p> :
        <div className="karaoke-project-list">{projects.map((project) => <div className="karaoke-project-row" key={project.id}>
          <button onClick={() => openProject(project)}><b>{project.title}</b><span>{project.artist} · {new Date(project.updated_at).toLocaleDateString('ru-RU')}</span></button>
          <button onClick={() => deleteProject(project)} aria-label={'Удалить проект ' + project.title}>Удалить</button>
        </div>)}</div>}
      <button className="karaoke-primary" onClick={saveProject} disabled={savingProject}>{savingProject ? 'Сохраняем…' : selectedProjectId ? 'Сохранить изменения' : 'Сохранить проект'}</button>
    </div>
    <div className="karaoke-mode-switch"><button className={mode === 'edit' ? 'active' : ''} onClick={() => setMode('edit')}><WandSparkles size={16}/> Создать караоке</button><button className={mode === 'preview' ? 'active' : ''} onClick={() => setMode('preview')}><CirclePlay size={16}/> Предпросмотр</button></div>
    <div className="karaoke-editor-grid">
      <div className="karaoke-setup-card">
        <div className="karaoke-card-heading"><span>01 / TRACK DETAILS</span><span>ИНФОРМАЦИЯ</span></div>
        <label>Название трека<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Название песни"/></label>
        <label>Имя артиста<input value={artist} onChange={(e) => setArtist(e.target.value)} onBlur={() => {}} placeholder="Имя артиста"/></label>
        <div className="karaoke-upload"><input id="sonora-karaoke-audio" type="file" accept=".wav,audio/wav,audio/x-wav" onChange={(e) => { const file = e.target.files?.[0]; if (!file) return; if (!/^audio\/(wav|x-wav)$/.test(file.type) && !file.name.toLowerCase().endsWith('.wav')) { setNotice('Поддерживаются только WAV-файлы.'); e.target.value = ''; return; } if (file.size > 50 * 1024 * 1024) { setNotice('Размер аудио не должен превышать 50 МБ.'); e.target.value = ''; return; } setAudioFile(file); setAudioPath(''); setNotice(''); }}/><label htmlFor="sonora-karaoke-audio"><FileAudio size={19}/><span><b>{audioFile ? audioFile.name : 'Загрузить аудиофайл'}</b><small>WAV · до 50 МБ</small></span><Upload size={17}/></label></div>
        <label>Текст песни<textarea rows="9" value={lyrics} onChange={(e) => setLyrics(e.target.value)} placeholder="Каждую строку начинай с новой строки..."/></label>
        <button className="karaoke-primary" onClick={startSync}>Начать синхронизацию <ChevronDown size={16}/></button>
        <div className="karaoke-import"><label htmlFor="sonora-ttml-import"><FileText size={16}/> Импортировать TTML</label><input id="sonora-ttml-import" type="file" accept=".ttml,.xml" onChange={(e) => importTTML(e.target.files?.[0])}/>{importName && <small>{importName}</small>}</div>
      </div>
      <div className="karaoke-work-card">
        <div className="karaoke-card-heading"><span>02 / TIME SYNC</span><span>{syncedCount} / {lineItems.length} СТРОК</span></div>
        {!audioUrl ? <div className="karaoke-empty"><AudioLines size={30}/><b>Твоя рабочая зона</b><span>Загрузи аудио и текст, чтобы начать синхронизацию.</span></div> : <>
          <audio ref={audioRef} src={audioUrl} preload="metadata" onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)} onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setCurrentTime(duration); setPlaying(false); }}/>
          <div className="karaoke-player"><button onClick={() => { const audio = audioRef.current; if (!audio) return; audio.paused ? audio.play() : audio.pause(); }} aria-label="Воспроизвести или поставить на паузу">{playing ? <Pause size={18}/> : <CirclePlay size={19}/>}</button><span>{formatClock(currentTime)} / {formatClock(duration)}</span><input aria-label="Позиция воспроизведения" type="range" min="0" max={duration || 1} step="0.05" value={Math.min(currentTime, duration || 1)} onChange={(e) => { if (audioRef.current) audioRef.current.currentTime = Number(e.target.value); }}/><button onClick={() => seek(-5)} aria-label="Назад на 5 секунд"><SkipBack size={16}/></button><button onClick={() => seek(5)} aria-label="Вперёд на 5 секунд"><SkipForward size={16}/></button></div>
          <div className="karaoke-player-options"><span>{artist || 'Артист'} — {title || 'Название трека'}</span><label>СКОРОСТЬ <select value={rate} onChange={(e) => { setRate(e.target.value); if (audioRef.current) audioRef.current.playbackRate = Number(e.target.value); }}><option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label></div>
          <div className="karaoke-sync-help">Включи трек и нажимай <b>Пробел</b> в начале каждой строки. На телефоне нажимай кнопку ниже.</div>
          <div className="karaoke-lines" ref={linesRef}>{lineItems.map((line, index) => <button key={index} data-line={index} className={`karaoke-line ${activeLine === index ? 'is-next' : ''} ${selectedLine === index ? 'is-selected' : ''} ${times[index] != null ? 'is-synced' : ''}`} onClick={() => selectLine(index)}><span>{times[index] == null ? '—' : formatTTMLTime(times[index])}</span><b>{line}</b>{times[index] != null && <Check size={15}/>}</button>)}</div>
          <div className="karaoke-actions"><button onClick={resetAll}><RotateCcw size={15}/> Сбросить всё</button><button onClick={resetLine}><RotateCcw size={15}/> Сбросить строку</button><button className="karaoke-export" onClick={exportTTML}><Download size={15}/> Экспорт TTML</button></div>
          <button className="karaoke-mobile-mark" onClick={markLine}>Поставить таймкод · {Math.min(activeLine + 1, lineItems.length)} / {lineItems.length}</button>
        </>}
      </div>
    </div>
    {mode === 'preview' && <div className="karaoke-preview-card"><div className="karaoke-card-heading"><span>03 / LIVE PREVIEW</span><span>ПРЕДПРОСМОТР</span></div>{!audioUrl || !lineItems.length ? <p>Сначала добавь аудио и текст песни.</p> : <div className="karaoke-preview-lines">{lineItems.map((line, index) => <div key={index} className={times[index] != null && currentTime >= times[index] && (index === times.length - 1 || currentTime < times[index + 1]) ? 'active' : ''}>{line}</div>)}</div>}</div>}
    {notice && <p className="karaoke-notice" role="status">{notice}</p>}
    <div className="karaoke-footnote"><span>SONORALAB CREATOR TOOLS</span><span>ТВОЙ ЗВУК. ТВОЯ ИСТОРИЯ.</span></div>
  </section>;
}
