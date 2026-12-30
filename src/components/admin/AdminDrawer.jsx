import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

/**
 * Side drawer used by every admin editor. It renders into <body> so the fixed
 * admin sidebar never fights with its stacking context.
 */
export default function AdminDrawer({
  open, onClose, title, subtitle, children, headerExtra = null, width = '720px', closeDisabled = false,
}) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => {
      const first = panelRef.current?.querySelector('input:not([type="file"]):not([type="checkbox"]), textarea, select');
      (first || panelRef.current)?.focus?.({ preventScroll: true });
    }, 80);
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      // Let the confirm dialog / preview modal on top handle its own Escape.
      if (document.querySelector('.modal')) return;
      if (!closeDisabled) onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, closeDisabled]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="adm-drawer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div
            className="adm-drawer__backdrop"
            onClick={() => { if (!closeDisabled) onClose?.(); }}
            aria-hidden="true"
          />
          <motion.div
            ref={panelRef}
            className="adm-drawer__panel"
            style={{ '--adm-drawer-w': width }}
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : 'Tahrirlash'}
            tabIndex={-1}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="adm-drawer__head">
              <div className="adm-drawer__head-text">
                {subtitle && <span className="mini-kicker mini-kicker--light">{subtitle}</span>}
                <h2>{title}</h2>
              </div>
              <div className="adm-drawer__head-actions">
                {headerExtra}
                <button
                  type="button"
                  className="adm-drawer__close"
                  onClick={() => { if (!closeDisabled) onClose?.(); }}
                  aria-label="Yopish"
                >
                  <X size={19} />
                </button>
              </div>
            </header>
            <div className="adm-drawer__body">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
