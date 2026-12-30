import { ArrowRight, BookOpen, Play, ShoppingBag } from 'lucide-react';
import Modal from './Modal.jsx';
import { formatDate, formatSom } from '../lib/format.js';

export default function MyCoursesModal({
  open, onClose, purchases = [], loading = false, onOpenCourse, onExplore,
}) {
  const totalSpent = purchases.reduce((sum, item) => sum + (item.amount || 0), 0);

  return (
    <Modal open={open} onClose={onClose} panelClassName="library-modal" labelledBy="library-title">
      <div className="library">
        <div className="library__head">
          <div>
            <span className="mini-kicker">Shaxsiy kutubxona</span>
            <h2 id="library-title">Mening kurslarim</h2>
          </div>
          {purchases.length > 0 && (
            <div className="library__summary">
              <span>{purchases.length} ta kurs</span>
              <strong>{formatSom(totalSpent)}</strong>
            </div>
          )}
        </div>

        {loading ? (
          <div className="library__list">
            {[0, 1].map((i) => <div key={i} className="library-card library-card--skeleton" />)}
          </div>
        ) : purchases.length === 0 ? (
          <div className="library__empty">
            <span className="library__empty-icon"><ShoppingBag size={28} /></span>
            <h3>Hali kurslaringiz yo‘q</h3>
            <p>Kurslardan birini tanlab, o‘qishni bugun boshlang. Sotib olingan barcha kurslar shu yerda saqlanadi.</p>
            <button type="button" className="btn btn--dark btn--md" onClick={onExplore}>
              Kurslarni ko‘rish <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          <div className="library__list">
            {purchases.map((purchase) => {
              const course = purchase.course;
              if (!course) return null;
              return (
                <article key={purchase.id} className="library-card">
                  <img src={course.cover} alt={course.title} />
                  <div className="library-card__body">
                    <span className="library-card__meta">{course.category} · {formatDate(purchase.created_at)}</span>
                    <h3>{course.title}</h3>
                    <div className="library-card__stats">
                      <span><BookOpen size={14} /> {course.videos?.length || 0} ta dars</span>
                      <span>{formatSom(purchase.amount)}</span>
                    </div>
                  </div>
                  <button type="button" className="btn btn--dark btn--md library-card__btn" onClick={() => onOpenCourse(course)}>
                    <Play size={15} fill="currentColor" /> Davom etish
                  </button>
                </article>
              );
            })}
          </div>
        )}

        <div className="library__foot">
          <span>Yangi bilimlar kutubxonangizni to‘ldirishda davom eting.</span>
          <button type="button" className="link-btn" onClick={onExplore}>
            Yana kurs tanlash <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </Modal>
  );
}
