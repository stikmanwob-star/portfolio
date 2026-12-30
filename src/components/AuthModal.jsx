import { useEffect, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import Modal from './Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function AuthModal({ open, mode = 'login', onModeChange, onClose, onSuccess, reason = '' }) {
  const { login, register } = useAuth();
  const toast = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isLogin = mode === 'login';

  useEffect(() => {
    setError('');
  }, [mode, open]);

  useEffect(() => {
    if (!open) {
      setPassword('');
      setShowPassword(false);
      setError('');
    }
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!isLogin && name.trim().length < 2) {
      setError('Ismingizni to‘liq kiriting.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError('Email manzilni to‘g‘ri kiriting.');
      return;
    }
    if (password.length < 6) {
      setError('Parol kamida 6 ta belgidan iborat bo‘lsin.');
      return;
    }
    setBusy(true);
    try {
      const user = isLogin
        ? await login(cleanEmail, password)
        : await register(name.trim(), cleanEmail, password);
      toast.push(isLogin ? `Xush kelibsiz, ${user.name.split(' ')[0]}!` : 'Ro‘yxatdan muvaffaqiyatli o‘tdingiz!');
      setPassword('');
      setName('');
      if (!isLogin) setEmail('');
      onSuccess?.(user);
    } catch (err) {
      setError(err.message || 'Xatolik yuz berdi. Qayta urinib ko‘ring.');
    } finally {
      setBusy(false);
    }
  }

  function fillDemo() {
    setEmail('aziz@demo.uz');
    setPassword('demo1234');
    setError('');
  }

  return (
    <Modal open={open} onClose={onClose} panelClassName="auth-modal" labelledBy="auth-title">
      <div className="auth-modal__top">
        <span className="auth-modal__logo">J<span /></span>
        <span className="mini-kicker">{isLogin ? 'Hisobingizga kirish' : 'Yangi hisob yaratish'}</span>
        <h2 id="auth-title">{isLogin ? 'Qaytganingizdan xursandmiz.' : 'O‘rganishni bugun boshlang.'}</h2>
        <p>
          {isLogin
            ? 'Kurslaringiz, darsliklaringiz va yuklamalaringiz sizni kutmoqda.'
            : 'Bir daqiqada ro‘yxatdan o‘ting va kurslarni qulay kutubxonangizda saqlang.'}
        </p>
        {reason && <div className="auth-modal__reason">{reason}</div>}
      </div>

      <div className="auth-tabs" role="tablist" aria-label="Kirish yoki ro‘yxatdan o‘tish">
        <button
          type="button"
          role="tab"
          aria-selected={isLogin}
          className={isLogin ? 'is-active' : ''}
          onClick={() => onModeChange?.('login')}
        >
          Kirish
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={!isLogin}
          className={!isLogin ? 'is-active' : ''}
          onClick={() => onModeChange?.('register')}
        >
          Ro‘yxatdan o‘tish
        </button>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {!isLogin && (
          <label className="field">
            <span className="field__label">Ism va familiya</span>
            <span className="field__control">
              <User size={18} />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Masalan: Aziz Karimov"
                autoComplete="name"
                maxLength={80}
              />
            </span>
          </label>
        )}

        <label className="field">
          <span className="field__label">Email</span>
          <span className="field__control">
            <Mail size={18} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="siz@email.com"
              autoComplete="email"
              inputMode="email"
            />
          </span>
        </label>

        <label className="field">
          <span className="field__label">Parol</span>
          <span className="field__control">
            <Lock size={18} />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Kamida 6 ta belgi"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
            />
            <button
              type="button"
              className="field__eye"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>

        {error && <div className="form-error" role="alert">{error}</div>}

        <button type="submit" className="btn btn--dark btn--lg btn--full auth-submit" disabled={busy}>
          {busy ? <span className="spinner" aria-hidden="true" /> : null}
          {busy ? 'Tekshirilmoqda...' : isLogin ? 'Kirish' : 'Hisob yaratish'}
          {!busy && <ArrowRight size={18} />}
        </button>

        {isLogin && (
          <button type="button" className="auth-demo" onClick={fillDemo}>
            Demo hisobni sinash <span>aziz@demo.uz · demo1234</span>
          </button>
        )}
      </form>

      <p className="auth-modal__foot">
        {isLogin ? 'Hisobingiz yo‘qmi?' : 'Hisobingiz bormi?'}{' '}
        <button type="button" onClick={() => onModeChange?.(isLogin ? 'register' : 'login')}>
          {isLogin ? 'Ro‘yxatdan o‘ting' : 'Kirish'}
        </button>
      </p>
    </Modal>
  );
}
