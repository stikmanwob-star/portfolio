import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight, BookMarked, ChevronDown, LayoutDashboard, LogOut, Menu, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { initials } from '../lib/format.js';
import MusicWidget from './MusicWidget.jsx';

const NAV = [
  { id: 'top', label: 'Asosiy', href: '#top' },
  { id: 'portfolio', label: 'Portfolio', href: '#portfolio' },
  { id: 'kurslar', label: 'Kurslar', href: '#kurslar' },
  { id: 'contact', label: 'Bog‘lanish', href: '#contact' },
];

export default function Header({ onOpenAuth, onOpenMyCourses, onOpenAdmin }) {
  const { user, logout } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState('top');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const userMenuRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const sections = ['portfolio', 'kurslar', 'contact']
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (!sections.length) return undefined;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) setActive(entry.target.id);
      }
    }, { rootMargin: '-38% 0px -52% 0px', threshold: 0.01 });
    sections.forEach((section) => observer.observe(section));
    const onTop = () => {
      if (window.scrollY < window.innerHeight * 0.55) setActive('top');
    };
    window.addEventListener('scroll', onTop, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onTop);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') setMobileOpen(false); };
    document.addEventListener('keydown', onKey);
    const onResize = () => { if (window.innerWidth > 960) setMobileOpen(false); };
    window.addEventListener('resize', onResize);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!userOpen) return undefined;
    const onPointerDown = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setUserOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setUserOpen(false); };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [userOpen]);

  useEffect(() => {
    setUserOpen(false);
  }, [user?.id]);

  const closeMobile = () => setMobileOpen(false);

  function handleLogout() {
    setUserOpen(false);
    setMobileOpen(false);
    logout();
  }

  return (
    <header className={`site-header ${scrolled || mobileOpen ? 'is-scrolled' : ''}`}>
      <div className="container header__inner">
        <a href="#top" className="brand" onClick={closeMobile} aria-label="Javohir — bosh sahifa">
          <span className="brand__mark">J<span className="brand__dot" /></span>
          <span className="brand__text">
            <strong>Javohir</strong>
            <small>dasturchi &amp; mentor</small>
          </span>
        </a>

        <nav className="header__nav" aria-label="Asosiy navigatsiya">
          {NAV.map((item) => (
            <a
              key={item.id}
              href={item.href}
              className={`nav__link ${active === item.id ? 'is-active' : ''}`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="header__actions">
          <MusicWidget />

          {user ? (
            <div className="user-menu" ref={userMenuRef}>
              <button
                type="button"
                className={`user-chip ${userOpen ? 'is-open' : ''}`}
                onClick={() => setUserOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={userOpen}
                aria-label="Hisob menyusi"
              >
                <span className={`avatar ${user.role === 'admin' ? 'avatar--admin' : ''}`}>{initials(user.name)}</span>
                <span className="user-chip__name">{user.name.split(' ')[0]}</span>
                <ChevronDown size={14} className="user-chip__chev" />
              </button>

              <AnimatePresence>
                {userOpen && (
                  <motion.div
                    className="user-pop"
                    role="menu"
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="user-pop__head">
                      <span className={`avatar avatar--lg ${user.role === 'admin' ? 'avatar--admin' : ''}`}>{initials(user.name)}</span>
                      <div>
                        <strong>{user.name}</strong>
                        <span>{user.email}</span>
                      </div>
                    </div>
                    <div className="user-pop__body">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => { setUserOpen(false); onOpenMyCourses(); }}
                      >
                        <BookMarked size={17} /> Mening kurslarim
                      </button>
                      {user.role === 'admin' && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => { setUserOpen(false); onOpenAdmin(); }}
                        >
                          <LayoutDashboard size={17} /> Admin panel
                          <span className="kbd-hint">⇧T</span>
                        </button>
                      )}
                      <button type="button" role="menuitem" className="is-danger" onClick={handleLogout}>
                        <LogOut size={17} /> Chiqish
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn--ghost btn--sm header__auth"
              onClick={() => onOpenAuth('login')}
            >
              Kirish
            </button>
          )}

          <button
            type="button"
            className="menu-toggle"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Menyuni yopish' : 'Menyuni ochish'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="mobile-menu"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <nav className="mobile-menu__nav" aria-label="Mobil navigatsiya">
              {NAV.map((item, index) => (
                <a key={item.id} href={item.href} onClick={closeMobile} className={active === item.id ? 'is-active' : ''}>
                  <span className="mobile-menu__num">0{index + 1}</span>
                  {item.label}
                  <ArrowUpRight size={19} />
                </a>
              ))}
            </nav>

            <div className="mobile-menu__foot">
              {user ? (
                <>
                  <div className="mobile-menu__user">
                    <span className={`avatar ${user.role === 'admin' ? 'avatar--admin' : ''}`}>{initials(user.name)}</span>
                    <div>
                      <strong>{user.name}</strong>
                      <span>{user.email}</span>
                    </div>
                  </div>
                  <div className="mobile-menu__actions">
                    <button type="button" className="btn btn--dark btn--md" onClick={() => { closeMobile(); onOpenMyCourses(); }}>
                      <BookMarked size={17} /> Mening kurslarim
                    </button>
                    {user.role === 'admin' && (
                      <button type="button" className="btn btn--ghost btn--md" onClick={() => { closeMobile(); onOpenAdmin(); }}>
                        <LayoutDashboard size={17} /> Admin panel
                      </button>
                    )}
                    <button type="button" className="btn btn--ghost btn--md" onClick={handleLogout}>
                      <LogOut size={17} /> Chiqish
                    </button>
                  </div>
                </>
              ) : (
                <div className="mobile-menu__actions mobile-menu__actions--row">
                  <button type="button" className="btn btn--dark btn--md" onClick={() => { closeMobile(); onOpenAuth('register'); }}>
                    Ro‘yxatdan o‘tish
                  </button>
                  <button type="button" className="btn btn--ghost btn--md" onClick={() => { closeMobile(); onOpenAuth('login'); }}>
                    Kirish
                  </button>
                </div>
              )}
              <a href="https://t.me/Javohuzyt" target="_blank" rel="noreferrer" className="mobile-menu__tg">
                <span>Telegram</span> @Javohuzyt <ArrowUpRight size={16} />
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
