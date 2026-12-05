import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import { MessageCircle, RefreshCw, Send, CheckCircle2, Clock3, CircleDot, X } from 'lucide-react';

const statusNames = { open: 'Новое', in_progress: 'В работе', resolved: 'Решено' };
const categoryNames = { release: 'Релизы', profile: 'Профиль', payment: 'Выплаты', verification: 'Верификация', technical: 'Технический вопрос', other: 'Другое' };

export default function AdminSupport({ user }) {
  const [tickets, setTickets] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    const [ticketResult, profileResult] = await Promise.all([
      supabase.from('support_tickets').select('*').order('updated_at', { ascending: false }),
      supabase.from('artist_profiles').select('user_id,artist_name')
    ]);
    if (ticketResult.error) {
      setError('Не удалось загрузить обращения. Проверь, что support_tickets создана и у администратора есть доступ.');
    } else {
      setTickets(ticketResult.data || []);
      setProfiles(Object.fromEntries((profileResult.data || []).map(p => [p.user_id, p.artist_name])));
    }
    setLoading(false);
  }, []);

  const loadMessages = useCallback(async (ticketId) => {
    const { data, error: queryError } = await supabase
      .from('support_messages').select('*').eq('ticket_id', ticketId)
      .order('created_at', { ascending: true });
    if (queryError) setError('Не удалось загрузить сообщения этого обращения.');
    else setMessages(data || []);
  }, []);

  useEffect(() => { loadTickets(); }, [loadTickets]);

  useEffect(() => {
    const channel = supabase.channel('sonora-admin-support')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, () => loadTickets())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loadTickets]);

  useEffect(() => {
    if (!selected) { setMessages([]); return; }
    loadMessages(selected.id);
    const channel = supabase.channel('sonora-admin-ticket-' + selected.id)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'support_messages',
        filter: 'ticket_id=eq.' + selected.id
      }, payload => setMessages(old => old.some(m => m.id === payload.new.id) ? old : [...old, payload.new]))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selected, loadMessages]);

  const reply = async (event) => {
    event.preventDefault();
    if (!draft.trim() || !selected || selected.status === 'resolved') return;
    setBusy(true); setError('');
    const { data, error: sendError } = await supabase.from('support_messages')
      .insert({ ticket_id: selected.id, sender_id: user.id, body: draft.trim() })
      .select().single();
    if (sendError) setError('Не удалось отправить ответ. Проверь права на support_messages.');
    else {
      setMessages(old => old.some(m => m.id === data.id) ? old : [...old, data]);
      setDraft('');
      if (selected.status === 'open') await changeStatus('in_progress', false);
    }
    setBusy(false);
  };

  const changeStatus = async (status, manageBusy = true) => {
    if (!selected) return;
    if (manageBusy) setBusy(true);
    setError('');
    const { data, error: updateError } = await supabase.from('support_tickets')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', selected.id).select().single();
    if (updateError) setError('Не удалось изменить статус обращения. Проверь RLS-политику администратора.');
    else {
      setSelected(data);
      setTickets(old => old.map(ticket => ticket.id === data.id ? data : ticket));
    }
    if (manageBusy) setBusy(false);
  };

  const counts = {
    open: tickets.filter(t => t.status === 'open').length,
    in_progress: tickets.filter(t => t.status === 'in_progress').length,
    resolved: tickets.filter(t => t.status === 'resolved').length
  };

  return <section className="admin-support">
    <div className="admin-list-head">
      <div><h2>SONORA SUPPORT</h2><p className="admin-support-subtitle">Обращения и диалоги с артистами</p></div>
      <button onClick={loadTickets} disabled={loading}><RefreshCw size={15}/> Обновить</button>
    </div>
    <div className="admin-support-stats">
      <div><CircleDot size={16}/><span>Новые</span><b>{counts.open}</b></div>
      <div><Clock3 size={16}/><span>В работе</span><b>{counts.in_progress}</b></div>
      <div><CheckCircle2 size={16}/><span>Решены</span><b>{counts.resolved}</b></div>
    </div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <div className="admin-support-layout">
      <div className="admin-support-list">
        {loading ? <p className="admin-empty">Загружаем обращения...</p> : tickets.length === 0 ?
          <div className="admin-empty"><MessageCircle size={24}/><p>Обращений пока нет.</p></div> :
          tickets.map(ticket => <button key={ticket.id}
            className={'admin-support-ticket ' + (selected?.id === ticket.id ? 'selected' : '')}
            onClick={() => setSelected(ticket)}>
            <span className="admin-support-ticket-top"><b>{ticket.subject}</b><i className={'admin-support-status ' + ticket.status}>{statusNames[ticket.status] || ticket.status}</i></span>
            <span className="admin-support-artist">{profiles[ticket.user_id] || 'Артист SONORA'} · {categoryNames[ticket.category] || ticket.category}</span>
            <time>{new Date(ticket.updated_at || ticket.created_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</time>
          </button>)}
      </div>
      <div className="admin-support-chat">
        {!selected ? <div className="admin-support-placeholder"><MessageCircle size={30}/><b>ВЫБЕРИ ОБРАЩЕНИЕ</b><span>Здесь появится переписка с артистом.</span></div> : <>
          <div className="admin-support-chat-head">
            <div><b>{selected.subject}</b><span>{profiles[selected.user_id] || 'Артист SONORA'} · {categoryNames[selected.category] || selected.category}</span></div>
            <button className="community-icon-button" onClick={() => setSelected(null)} aria-label="Закрыть диалог"><X size={16}/></button>
          </div>
          <div className="admin-support-messages">
            {messages.length === 0 ? <p className="community-no-messages">Артист ещё не отправил сообщение.</p> : messages.map(message =>
              <div key={message.id} className={'community-message ' + (message.sender_id === user.id ? 'mine' : 'theirs')}>
                <p>{message.body}</p><time>{new Date(message.created_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}</time>
                <small>{message.sender_id === user.id ? 'SONORA SUPPORT' : 'АРТИСТ'}</small>
              </div>
            )}
          </div>
          <div className="admin-support-controls">
            <label>Статус<select value={selected.status} disabled={busy} onChange={e => changeStatus(e.target.value)}>
              <option value="open">Новое</option><option value="in_progress">В работе</option><option value="resolved">Решено</option>
            </select></label>
            {selected.status === 'resolved' ? <p>Обращение решено. При необходимости статус можно изменить и продолжить диалог.</p> :
              <form className="community-send" onSubmit={reply}>
                <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Напиши ответ артисту..." aria-label="Ответ артисту"/>
                <button disabled={busy || !draft.trim()} aria-label="Отправить ответ"><Send size={17}/></button>
              </form>}
          </div>
        </>}
      </div>
    </div>
  </section>;
}
