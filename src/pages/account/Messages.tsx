import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Ban, Flag, ImagePlus, MessageCircle, Send, X } from 'lucide-react';
import Seo from '../../components/Seo';
import Avatar from '../../components/Avatar';
import ReportDialog from '../../components/ReportDialog';
import { ConfirmDialog } from '../../components/Modal';
import { EmptyState, ErrorState, LoadingBlock, Spinner } from '../../components/Feedback';
import { supabase } from '../../lib/supabase';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import { useCounts } from '../../contexts/CountsContext';
import { useToast } from '../../contexts/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { attachmentUrl, blockUser, listMessages, markRead, myConversations, sendMessage, unblockUser } from '../../services/messages';
import { adImageUrl } from '../../utils/storage';
import { checkImage } from '../../utils/image';
import { formatDateTime, formatRelative } from '../../utils/format';
import { errorKey } from '../../utils/errors';
import type { ConversationSummary, Message } from '../../types/models';

function Attachment({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    void attachmentUrl(path).then(setUrl);
  }, [path]);
  return url ? <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt="" loading="lazy" /></a> : <Spinner small />;
}

function Thread({ conv, onChanged }: { conv: ConversationSummary; onChanged: () => void }) {
  const { t, lang } = useI18n();
  const { user, canPublish } = useAuth();
  const { refresh } = useCounts();
  const { notify } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [report, setReport] = useState<{ messageId?: string } | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    listMessages(conv.conversation_id).then((m) => {
      if (!active) return;
      setMessages(m);
      setLoading(false);
      void markRead(conv.conversation_id).then(refresh);
    });
    // Realtime: RLS ensures only participants receive these rows
    const channel = supabase
      .channel(`conv:${conv.conversation_id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conv.conversation_id}` }, (payload) => {
        const m = payload.new as Message;
        setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
        if (m.sender_id !== user?.id) void markRead(conv.conversation_id).then(refresh);
      })
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [conv.conversation_id, user?.id, refresh]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || (!body.trim() && !file)) return;
    setSending(true);
    try {
      const m = await sendMessage(conv.conversation_id, user.id, body, file ?? undefined);
      setMessages((cur) => (cur.some((x) => x.id === m.id) ? cur : [...cur, m]));
      setBody('');
      setFile(null);
      onChanged();
    } catch (err) {
      notify(t(errorKey(err)), 'error');
    } finally {
      setSending(false);
    }
  };

  const toggleBlock = async () => {
    if (!user || !conv.other_user_id) return;
    try {
      if (conv.is_blocked) {
        await unblockUser(user.id, conv.other_user_id);
        notify(t('messages.unblockedDone'));
      } else {
        await blockUser(user.id, conv.other_user_id);
        notify(t('messages.blockedDone'));
      }
      setBlockOpen(false);
      onChanged();
    } catch (err) {
      notify(t(errorKey(err)), 'error');
    }
  };

  return (
    <div className="chat-thread">
      <div className="chat-head">
        <Link to="/account/messages" className="icon-btn mobile-only" aria-label={t('common.back')}><ArrowLeft size={20} className="flip-rtl" /></Link>
        <Avatar name={conv.other_name} url={conv.other_avatar} />
        <div className="grow" style={{ minWidth: 0 }}>
          <strong>{conv.other_name || '—'}</strong>
          {conv.advertisement_id && conv.ad_title && (
            <Link to={`/ad/${conv.advertisement_id}`} className="small muted" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {t('messages.aboutAd', { title: conv.ad_title })}
            </Link>
          )}
        </div>
        <button className="icon-btn" title={t('common.report')} aria-label={t('common.report')} onClick={() => setReport({})}><Flag size={18} /></button>
        <button className="icon-btn" title={conv.is_blocked ? t('common.unblock') : t('common.block')} aria-label={conv.is_blocked ? t('common.unblock') : t('common.block')} onClick={() => (conv.is_blocked ? void toggleBlock() : setBlockOpen(true))}><Ban size={18} color={conv.is_blocked ? 'var(--danger)' : undefined} /></button>
      </div>
      <div className="chat-messages">
        {loading ? <LoadingBlock /> : messages.map((m) => {
          const mine = m.sender_id === user?.id;
          return (
            <div key={m.id} className={`bubble${mine ? ' mine' : ''}`}>
              {m.attachment_path && <Attachment path={m.attachment_path} />}
              {m.body}
              <time dateTime={m.created_at}>
                {formatDateTime(m.created_at, lang)}
                {!mine && <button className="btn-ghost" style={{ border: 0, background: 'none', cursor: 'pointer', color: 'inherit', fontSize: '0.7rem', marginInlineStart: 8 }} onClick={() => setReport({ messageId: m.id })}>{t('messages.reportMessage')}</button>}
              </time>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>
      {conv.is_blocked ? (
        <div className="alert alert-warning" style={{ margin: 12 }}>{t('messages.blockedNote')}</div>
      ) : !canPublish ? (
        <div className="alert alert-warning" style={{ margin: 12 }}>{t('ad.verifyToContact')} <Link to="/verify-phone" className="btn btn-primary btn-sm">{t('auth.verifyNow')}</Link></div>
      ) : (
        <form className="chat-compose" onSubmit={send}>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            const c = checkImage(f);
            if (c !== 'ok') return notify(t(c === 'type' ? 'validation.imageType' : 'validation.imageSize'), 'error');
            setFile(f);
          }} />
          <button type="button" className="icon-btn" onClick={() => fileInput.current?.click()} aria-label={t('messages.attach')}><ImagePlus size={20} /></button>
          <div className="grow stack-sm">
            {file && <span className="chip" style={{ alignSelf: 'flex-start' }}>{t('messages.image')}: {file.name} <X size={12} onClick={() => setFile(null)} /></span>}
            <textarea className="textarea" rows={1} maxLength={4000} value={body} placeholder={t('messages.typeMessage')} onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(e); } }} aria-label={t('messages.typeMessage')} />
          </div>
          <button className="btn btn-primary" disabled={sending || (!body.trim() && !file)} aria-label={t('messages.send')}>{sending ? <Spinner small /> : <Send size={18} className="flip-rtl" />}</button>
        </form>
      )}
      <ConfirmDialog open={blockOpen} title={t('common.block')} body={t('messages.blockConfirm')} danger onClose={() => setBlockOpen(false)} onConfirm={() => void toggleBlock()} />
      {report && (
        <ReportDialog open onClose={() => setReport(null)}
          target={report.messageId ? { target_type: 'message', message_id: report.messageId } : { target_type: 'user', reported_user_id: conv.other_user_id ?? undefined }} />
      )}
    </div>
  );
}

export default function Messages() {
  const { id } = useParams();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(() => myConversations(), []);
  const active = data?.find((c) => c.conversation_id === id);

  useEffect(() => {
    if (id && data && !active) navigate('/account/messages', { replace: true });
  }, [id, data, active, navigate]);

  if (loading) return <LoadingBlock />;
  if (error) return <ErrorState onRetry={reload} />;
  if (!data!.length) return <EmptyState icon={<MessageCircle size={44} />} title={t('account.noMessages')} action={<Link to="/search" className="btn btn-primary">{t('nav.browse')}</Link>} />;

  return (
    <>
      <Seo title={t('messages.title')} noindex />
      <div className={`chat${active ? ' has-active' : ''}`}>
        <div className="chat-list">
          {data!.map((c) => (
            <Link key={c.conversation_id} to={`/account/messages/${c.conversation_id}`} className={`chat-item${c.conversation_id === id ? ' active' : ''}`}>
              {c.ad_image ? <img src={adImageUrl(c.ad_image, 120) ?? ''} alt="" style={{ width: 48, height: 48, borderRadius: 10, objectFit: 'cover' }} /> : <Avatar name={c.other_name} url={c.other_avatar} size="md" />}
              <div className="meta">
                <strong>{c.other_name || '—'}</strong>
                <span className="small muted">{c.ad_title}</span>
                <span className="small" style={{ color: c.unread_count ? 'var(--green)' : 'var(--muted)', fontWeight: c.unread_count ? 600 : 400 }}>{c.last_message_preview}</span>
              </div>
              <div className="stack-sm" style={{ alignItems: 'flex-end' }}>
                <span className="small muted" style={{ whiteSpace: 'nowrap' }}>{formatRelative(c.last_message_at, lang)}</span>
                {c.unread_count > 0 && <span className="unread">{c.unread_count}</span>}
              </div>
            </Link>
          ))}
        </div>
        {active ? <Thread key={active.conversation_id} conv={active} onChanged={reload} /> : (
          <div className="chat-thread" style={{ display: 'grid', placeItems: 'center' }}><p className="muted">{t('messages.selectConversation')}</p></div>
        )}
      </div>
    </>
  );
}
