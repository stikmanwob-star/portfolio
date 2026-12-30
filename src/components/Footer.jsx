import { ArrowUp, ArrowUpRight, Send } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <a href="#top" className="brand brand--light" aria-label="Javohir — bosh sahifa">
              <span className="brand__mark brand__mark--light">J<span className="brand__dot" /></span>
              <span className="brand__text">
                <strong>Javohir</strong>
                <small>dasturchi &amp; mentor</small>
              </span>
            </a>
            <p>G‘oyalarni tushunarli, tez va chiroyli raqamli mahsulotlarga aylantiraman. Bilimimni esa kurslarda ulashaman.</p>
          </div>

          <div className="footer__col">
            <span className="footer__label">Sahifalar</span>
            <a href="#top">Asosiy</a>
            <a href="#portfolio">Shaxsiy portfolio</a>
            <a href="#kurslar">Kurslar</a>
            <a href="#bepul-darslar">Bepul darsliklar</a>
            <a href="#contact">Bog‘lanish</a>
          </div>

          <div className="footer__col">
            <span className="footer__label">Aloqa</span>
            <a href="https://t.me/Javohuzyt" target="_blank" rel="noreferrer" className="footer__tg">
              <Send size={15} /> @Javohuzyt <ArrowUpRight size={14} />
            </a>
            <span className="footer__muted">Telegram orqali loyiha, kurs va hamkorlik bo‘yicha yozishingiz mumkin.</span>
          </div>
        </div>

        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} Javohir. Barcha huquqlar himoyalangan.</span>
          <div className="footer__bottom-right">
            <Link to="/admin" className="footer__admin">
              Admin panel <kbd>Shift</kbd><span>+</span><kbd>T</kbd>
            </Link>
            <a href="#top" className="footer__up" aria-label="Sahifa boshiga qaytish">
              <ArrowUp size={16} />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
