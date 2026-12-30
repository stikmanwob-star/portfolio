import { AlertTriangle } from 'lucide-react';
import Modal from '../Modal.jsx';

export default function ConfirmDialog({
  open, title = 'Ishonchingiz komilmi?', message, confirmLabel = 'O‘chirish', cancelLabel = 'Bekor qilish',
  danger = true, busy = false, onConfirm, onClose,
}) {
  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} panelClassName="confirm-modal" showClose={false}>
      <div className="confirm">
        <span className={`confirm__icon ${danger ? 'is-danger' : ''}`}>
          <AlertTriangle size={22} />
        </span>
        <h3>{title}</h3>
        <p>{message}</p>
        <div className="confirm__actions">
          <button type="button" className="adm-btn adm-btn--ghost" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`adm-btn ${danger ? 'adm-btn--danger' : 'adm-btn--primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy && <span className="spinner spinner--sm" aria-hidden="true" />}
            {busy ? 'Bajarilmoqda...' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
