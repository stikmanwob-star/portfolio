import {
  ArrowRight, BookOpen, Check, Clock3, Download, FileText, Lock, Play, Sparkles, Unlock,
} from 'lucide-react';
import Modal from './Modal.jsx';
import { formatSom, formatNumber } from '../lib/format.js';

export default function CourseModal({ open, course, onClose, onBuy, onOpenPlayer }) {
  if (!course) return null;
  const discount = course.old_price && course.old_price > course.price
    ? Math.round((1 - course.price / course.old_price) * 100)
    : 0;
  const hasPreview = course.videos?.some((v) => v.is_preview && !v.locked);

  return (
    <Modal open={open} onClose={onClose} panelClassName="course-modal" labelledBy="course-modal-title">
      {course && (
        <div className="course-modal__inner" key={course.id}>
          <div className="course-modal__cover">
            <img src={course.cover} alt={course.title} />
            <div className="course-modal__cover-shade" />
            <div className="course-modal__chips">
              <span className="chip chip--lime">{course.category || 'Kurs'}</span>
              {course.featured && <span className="chip chip--glass"><Sparkles size={13} /> Eng ommabop</span>}
              {course.has_access && <span className="chip chip--glass"><Unlock size={13} /> Sizda mavjud</span>}
            </div>
            <div className="course-modal__heading">
              <span className="mini-kicker mini-kicker--light">{course.level || 'Onlayn kurs'}</span>
              <h2 id="course-modal-title">{course.title}</h2>
              <p>{course.subtitle}</p>
            </div>
          </div>

          <div className="course-modal__body">
            <div className="course-modal__main">
              <section>
                <h3>Kurs haqida</h3>
                <p className="course-modal__desc">{course.description}</p>
              </section>

              {course.outcomes?.length > 0 && (
                <section>
                  <h3>Kurs yakunida siz:</h3>
                  <ul className="outcome-grid">
                    {course.outcomes.map((item) => (
                      <li key={item}><span><Check size={14} strokeWidth={3} /></span>{item}</li>
                    ))}
                  </ul>
                </section>
              )}

              <section>
                <div className="course-modal__section-head">
                  <h3>Kurs dasturi</h3>
                  <span>{course.videos?.length || 0} ta video dars</span>
                </div>
                <div className="curriculum">
                  {(course.videos || []).map((video, index) => {
                    const unlocked = !video.locked;
                    return (
                      <button
                        key={video.id}
                        type="button"
                        className={`curriculum__row ${unlocked ? 'is-open' : 'is-locked'}`}
                        onClick={unlocked ? () => onOpenPlayer(course) : undefined}
                        disabled={!unlocked}
                      >
                        <span className="curriculum__num">{String(index + 1).padStart(2, '0')}</span>
                        <span className="curriculum__icon">
                          {unlocked ? <Play size={15} fill="currentColor" /> : <Lock size={14} />}
                        </span>
                        <span className="curriculum__title">{video.title}</span>
                        {video.is_preview && <span className="pill pill--lime">Bepul</span>}
                        <span className="curriculum__dur"><Clock3 size={13} /> {video.duration || '—'}</span>
                      </button>
                    );
                  })}
                  {(!course.videos || course.videos.length === 0) && (
                    <p className="muted-line">Darslar tez orada qo‘shiladi.</p>
                  )}
                </div>
              </section>

              {course.materials?.length > 0 && (
                <section>
                  <div className="course-modal__section-head">
                    <h3>Qo‘shimcha materiallar</h3>
                    <span>{course.materials.length} ta fayl</span>
                  </div>
                  <div className="material-list">
                    {course.materials.map((mat) => (
                      <div key={mat.id} className={`material-row ${mat.locked ? 'is-locked' : ''}`}>
                        <span className="material-row__icon"><FileText size={17} /></span>
                        <span className="material-row__title">{mat.title}</span>
                        {mat.locked ? (
                          <span className="material-row__lock"><Lock size={13} /> Sotib olingach</span>
                        ) : (
                          <a href={mat.url} className="material-row__dl"><Download size={14} /> Yuklab olish</a>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            <aside className="course-modal__aside">
              <div className="buy-card">
                <span className="mini-kicker">{course.has_access ? 'Sizning kutubxonangizda' : 'Kurs narxi'}</span>
                <div className="buy-card__price">
                  <strong>{formatSom(course.price)}</strong>
                  {discount > 0 && <s>{formatSom(course.old_price)}</s>}
                </div>
                {discount > 0 && !course.has_access && (
                  <span className="buy-card__discount">Bugun {discount}% tejamkorlik</span>
                )}

                {course.has_access ? (
                  <button type="button" className="btn btn--dark btn--lg btn--full" onClick={() => onOpenPlayer(course)}>
                    <Play size={17} fill="currentColor" /> Kursni boshlash
                  </button>
                ) : (
                  <>
                    <button type="button" className="btn btn--dark btn--lg btn--full" onClick={() => onBuy(course)}>
                      Sotib olish <ArrowRight size={17} />
                    </button>
                    {hasPreview && (
                      <button type="button" className="btn btn--ghost btn--md btn--full" onClick={() => onOpenPlayer(course)}>
                        <Play size={15} /> Bepul darsni ko‘rish
                      </button>
                    )}
                  </>
                )}

                <ul className="buy-card__meta">
                  <li><BookOpen size={15} /> {course.videos?.length || 0} ta video dars</li>
                  <li><FileText size={15} /> {course.materials?.length || 0} ta yuklanadigan material</li>
                  <li><Clock3 size={15} /> {course.level || 'Barcha darajalar uchun'}</li>
                  <li><Unlock size={15} /> Umrbod kirish</li>
                </ul>

                <p className="buy-card__note">
                  To‘lovdan so‘ng barcha darslar va materiallar darhol ochiladi. Demo rejimda haqiqiy pul yechilmaydi.
                </p>
              </div>
            </aside>
          </div>
        </div>
      )}
    </Modal>
  );
}
