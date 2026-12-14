import { useState } from 'react';
import Modal from './Modal';
import { useI18n } from '../contexts/I18nContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { submitReport, type ReportInput } from '../services/reports';
import { errorKey } from '../utils/errors';
import { REPORT_REASONS, type ReportReason } from '../types/models';

export default function ReportDialog({ open, onClose, target }: { open: boolean; onClose: () => void; target: Omit<ReportInput, 'reason' | 'details'> }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const { notify } = useToast();
  const [reason, setReason] = useState<ReportReason>('spam');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await submitReport(user.id, { ...target, reason, details });
      notify(t('report.submitted'));
      setDetails('');
      onClose();
    } catch (e) {
      notify(t(errorKey(e)), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('report.title')}
      footer={user ? (
        <>
          <button className="btn btn-ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button className="btn btn-danger" onClick={submit} disabled={busy}>{t('common.submit')}</button>
        </>
      ) : undefined}>
      {!user ? (
        <p>{t('report.loginRequired')}</p>
      ) : (
        <div className="stack">
          <fieldset className="stack-sm" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="label" style={{ marginBottom: 6 }}>{t('report.reason')}</legend>
            {REPORT_REASONS.map((r) => (
              <label key={r} className="checkbox">
                <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
                {t(`report.reasons.${r}`)}
              </label>
            ))}
          </fieldset>
          <div className="field">
            <label htmlFor="report-details">{t('report.details')}</label>
            <textarea id="report-details" className="textarea" maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} />
          </div>
        </div>
      )}
    </Modal>
  );
}
