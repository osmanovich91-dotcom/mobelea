import { supabase } from '../lib/supabase';
import type { ReportReason, ReportTarget } from '../types/models';

export interface ReportInput {
  target_type: ReportTarget;
  advertisement_id?: string;
  reported_user_id?: string;
  message_id?: string;
  review_id?: string;
  reason: ReportReason;
  details?: string;
}

export async function submitReport(reporterId: string, input: ReportInput): Promise<void> {
  const { error } = await supabase.from('reports').insert({ ...input, reporter_id: reporterId, details: input.details?.trim() || null });
  if (error) throw error;
}
