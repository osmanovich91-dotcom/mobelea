import { supabase } from '../lib/supabase';
import { compressImage } from '../utils/image';
import { randomFileName } from '../utils/storage';
import type { ConversationSummary, Message } from '../types/models';

export async function startConversation(adId: string, body: string): Promise<string> {
  const { data, error } = await supabase.rpc('start_conversation', { p_ad: adId, p_body: body });
  if (error) throw error;
  return data as string;
}

export async function myConversations(): Promise<ConversationSummary[]> {
  const { data, error } = await supabase.rpc('my_conversations');
  if (error) throw error;
  return (data as ConversationSummary[]) ?? [];
}

export async function unreadCount(): Promise<number> {
  const { data } = await supabase.rpc('unread_message_count');
  return Number(data ?? 0);
}

export async function listMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(500);
  if (error) throw error;
  return (data as Message[]) ?? [];
}

export async function sendMessage(conversationId: string, senderId: string, body: string, file?: File): Promise<Message> {
  let attachment_path: string | null = null;
  if (file) {
    const compressed = await compressImage(file, 1400);
    attachment_path = `${conversationId}/${senderId}/${randomFileName('webp')}`;
    const up = await supabase.storage.from('message-attachments').upload(attachment_path, compressed, { contentType: 'image/webp' });
    if (up.error) throw up.error;
  }
  const { data, error } = await supabase
    .from('messages')
    .insert({ conversation_id: conversationId, sender_id: senderId, body: body.trim() || null, attachment_path })
    .select('*')
    .single();
  if (error) throw error;
  return data as Message;
}

export async function markRead(conversationId: string): Promise<void> {
  await supabase.rpc('mark_conversation_read', { p_conversation: conversationId });
}

const signedCache = new Map<string, { url: string; exp: number }>();
export async function attachmentUrl(path: string): Promise<string | null> {
  const hit = signedCache.get(path);
  if (hit && hit.exp > Date.now()) return hit.url;
  const { data } = await supabase.storage.from('message-attachments').createSignedUrl(path, 3600);
  if (!data?.signedUrl) return null;
  signedCache.set(path, { url: data.signedUrl, exp: Date.now() + 3500_000 });
  return data.signedUrl;
}

export async function blockUser(blockerId: string, blockedId: string): Promise<void> {
  const { error } = await supabase.from('user_blocks').insert({ blocker_id: blockerId, blocked_id: blockedId });
  if (error && error.code !== '23505') throw error;
}

export async function unblockUser(blockerId: string, blockedId: string): Promise<void> {
  const { error } = await supabase.from('user_blocks').delete().eq('blocker_id', blockerId).eq('blocked_id', blockedId);
  if (error) throw error;
}
