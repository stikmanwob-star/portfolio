import { useEffect, useState } from 'react';
import { ArrowRight, Check, CreditCard, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import Modal from './Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { formatSom } from '../lib/format.js';

const METHODS = [
  { id: 'click', name: 'Click', note: 'Tez to‘lov', mark: 'C', color: '#00A8E8' },
  { id: 'payme', name: 'Payme', note: 'Ilova orqali', mark: 'P', color: '#33CCCC' },
  { id: 'uzum', name: 'Uzum Bank', note: 'Bir klik', mark: 'U', color: '#7F3FFF' },
  { id: 'karta', name: 'Bank kartasi', note: 'Visa / Mastercard', mark: 'K', color: '#11110f' },
];

export default function CheckoutModal({ open, course, onClose, onPaid }) {
  const { token } = useAuth();
  const toast = useToast();
  const [method, setMethod] = useState('click');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
      setBusy(false);
    }
  }, [open, course?.id]);

  if (!course) return null;
  const discount = course.old_price && course.old_price > course.price ? course.old_price - course.price : 0;

  async function handlePay(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const data = await api('/api/purchases', { method: 'POST', token, body: { courseId: course.id, method } });
      toast.push('To‘lov muvaffaqiyatli! Kurs kutubxonangizda ochildi.');
      onPaid?.(data);
    } catch (err) {
      setError(err.message || 'To‘lovni yakunlab bo‘lmadi. Qayta urinib ko‘ring.');
      if (err.status === 409) {
        // The user may already own the course in another tab — refresh their library.
        onPaid?.({ alreadyOwned: true });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} panelClassName="checkout-modal" labelledBy="checkout-title">
      <div className="checkout">
        <div className="checkout__head">
          <span className="mini-kicker">Buyurtmani rasmiylashtirish</span>
          <h2 id="checkout-title">To‘lovni yakunlash</h2>
          <p>Kurs to‘lovdan so‘ng darhol hisobingizga biriktiriladi.</p>
        </div>

        <div className="checkout__order">
          <img src={course.cover} alt={course.title} />
          <div>
            <strong>{course.title}</strong>
            <span>{course.level} · {course.videos?.length || 0} ta video dars</span>
          </div>
          <b>{formatSom(course.price)}</b>
        </div>

        <form onSubmit={handlePay}>
          <div className="checkout__label">To‘lov usulini tanlang</div>
          <div className="pay-methods" role="radiogroup" aria-label="To‘lov usuli">
            {METHODS.map((item) => {
              const active = method === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`pay-method ${active ? 'is-active' : ''}`}
                  onClick={() => setMethod(item.id)}
                >
                  <span className="pay-method__mark" style={{ background: item.color }}>{item.mark}</span>
                  <span className="pay-method__text">
                    <strong>{item.name}</strong>
                    <small>{item.note}</small>
                  </span>
                  <span className="pay-method__check">{active && <Check size={13} strokeWidth={3} />}</span>
                </button>
              );
            })}
          </div>

          <div className="checkout__summary">
            <div><span>Kurs narxi</span><span>{formatSom(course.price)}</span></div>
            {discount > 0 && (
              <div className="is-discount"><span>Chegirma</span><span>−{formatSom(discount)}</span></div>
            )}
            <div className="is-total"><span>Jami</span><strong>{formatSom(course.price)}</strong></div>
          </div>

          <div className="checkout__demo">
            <Sparkles size={17} />
            <p>
              <strong>Demo to‘lov rejimi.</strong> Haqiqiy pul yechilmaydi. «To‘lovni yakunlash» bosilganda kurs ochiladi va bu xarid admin panelda daromad sifatida qayd etiladi.
            </p>
          </div>

          {error && <div className="form-error" role="alert">{error}</div>}

          <button type="submit" className="btn btn--dark btn--lg btn--full checkout__submit" disabled={busy}>
            {busy ? <span className="spinner" aria-hidden="true" /> : <Lock size={16} />}
            {busy ? 'To‘lov tekshirilmoqda...' : `To‘lovni yakunlash — ${formatSom(course.price)}`}
            {!busy && <ArrowRight size={17} />}
          </button>
          <p className="checkout__secure">
            <ShieldCheck size={14} /> Ma’lumotlaringiz himoyalangan · Demo tranzaksiya
          </p>
        </form>
      </div>
    </Modal>
  );
}
