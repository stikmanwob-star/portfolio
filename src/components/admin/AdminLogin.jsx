import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function AdminLogin() {
  const { login, logout, user } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const wrongUser = user && user.role !== 'admin';

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError('Admin email manzilini to‘g‘ri kiriting.');
      return;
    }
    if (!password) {
      setError('Parolni kiriting.');
      return;
    }
    setBusy(true);
    try {
      const account = await login(cleanEmail, password);
      if (account.role !== 'admin') {
        logout();
        setError('Bu hisob admin huquqiga ega emas. Admin hisobi bilan kiring.');
        setPassword('');
      }
    } catch (err) {
      setError(err.message || 'Kirish amalga oshmadi. Qayta urinib ko‘ring.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="adm-login">
      <div className="adm-login__aside">
        <Link to="/" className="adm-login__brand">
          <span className="brand__mark brand__mark--light">J<span className="brand__dot" /></span>
          <span className="brand__text">
            <strong>Javohir</strong>
            <small>admin boshqaruv paneli</small>
          </span>
        </Link>

        <div className="adm-login__pitch">
          <span className="mini-kicker mini-kicker--light">Xususiy kirish</span>
          <h1>Saytni<br /><em>boshqarish</em><br />markazi.</h1>
          <p>
            Kurslar, video darslar, materiallar, portfolio loyihalari va bepul darsliklarni shu yerdan boshqarasiz.
            Barcha o‘zgarishlar saytda darhol ko‘rinadi.
          </p>
          <ul className="adm-login__perks">
            <li><i /> Kurs va darsliklarni qo‘shish, tahrirlash, o‘chirish</li>
            <li><i /> Portfolio yuklab olish turini boshqarish</li>
            <li><i /> Daromad, xaridlar va foydalanuvchilar statistikasi</li>
          </ul>
        </div>

        <div className="adm-login__aside-foot">
          <ShieldCheck size={16} />
          <span>Faqat administrator uchun himoyalangan hudud</span>
        </div>
      </div>

      <div className="adm-login__main">
        <div className="adm-login__card">
          <Link to="/" className="adm-login__back"><ArrowLeft size={15} /> Saytga qaytish</Link>

          <div className="adm-login__head">
            <span className="adm-login__lock"><Lock size={20} /></span>
            <h2>Admin panelga kirish</h2>
            <p>
              {wrongUser
                ? `Hozir «${user.name}» hisobi bilan tizimdasiz, lekin bu hisobda admin huquqi yo‘q. Davom etish uchun admin email va paroli bilan kiring.`
                : 'Davom etish uchun administrator email manzili va parolini kiriting.'}
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <label className="field">
              <span className="field__label">Admin email</span>
              <span className="field__control">
                <Mail size={18} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@email.com"
                  autoComplete="username"
                  inputMode="email"
                  autoFocus
                />
              </span>
            </label>

            <label className="field">
              <span className="field__label">Parol</span>
              <span className="field__control">
                <Lock size={18} />
                <input
                  type={show ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Parolingiz"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="field__eye"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>

            {error && <div className="form-error" role="alert">{error}</div>}

            <button type="submit" className="btn btn--dark btn--lg btn--full" disabled={busy}>
              {busy ? <span className="spinner" aria-hidden="true" /> : <ShieldCheck size={18} />}
              {busy ? 'Tekshirilmoqda...' : 'Panelga kirish'}
              {!busy && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="adm-login__hint">
            <kbd>Shift</kbd><span>+</span><kbd>T</kbd>
            <p>Admin panelga klaviatura bor qurilmada istalgan sahifadan <kbd>Shift</kbd><span>+</span><kbd>T</kbd> orqali ham o‘tishingiz mumkin. Telefonda to‘g‘ridan-to‘g‘ri <code>/admin</code> manziliga kiring.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
