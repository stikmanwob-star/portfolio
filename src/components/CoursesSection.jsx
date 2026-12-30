import { motion } from 'framer-motion';
import {
  ArrowRight, ArrowUpRight, Check, CheckCircle2, Clock3, Download, FileText,
  Infinity as InfinityIcon, MessageCircle, Play, Sparkles,
} from 'lucide-react';
import Reveal from './Reveal.jsx';
import Cover from './Cover.jsx';
import VenomButton from './VenomButton.jsx';
import { formatDate, formatSom } from '../lib/format.js';

const PERKS = [
  { icon: <InfinityIcon size={19} />, title: 'Umrbod kirish', text: 'Kursni bir marta oling va yangilanishlarni doimiy kuzatib boring.' },
  { icon: <Sparkles size={19} />, title: 'Amaliy loyihalar', text: 'Har bir modul oxirida real ish uchun kerak bo‘ladigan loyiha.' },
  { icon: <MessageCircle size={19} />, title: 'Telegram’da yordam', text: 'Savollaringizni @Javohuzyt orqali bevosita menga yuboring.' },
];

function CourseCard({ course, index, onOpenCourse, onBuy, onOpenPlayer }) {
  const featured = Boolean(course.featured);
  const owned = Boolean(course.has_access);
  const discount = course.old_price && course.old_price > course.price
    ? Math.round((1 - course.price / course.old_price) * 100)
    : 0;

  return (
    <motion.article
      className={`course-card ${featured ? 'course-card--featured' : ''} ${owned ? 'is-owned' : ''}`}
      initial={{ opacity: 0, y: 34 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.18 }}
      transition={{ duration: 0.7, delay: 0.08 + index * 0.1, ease: [0.22, 1, 0.36, 1] }}
    >
      <button
        type="button"
        className="course-card__cover"
        onClick={() => onOpenCourse(course)}
        aria-label={`${course.title} kursi dasturi bilan tanishish`}
      >
        <Cover src={course.cover} alt={course.title} className="course-card__img" letter={course.title?.[0] || 'K'} />
        <span className="course-card__cover-shade" aria-hidden="true" />
        <span className="course-card__badges">
          <span className={`chip ${featured ? 'chip--ink' : 'chip--glass'}`}>{course.category || 'Kurs'}</span>
          {featured && <span className="chip chip--lime"><Sparkles size={13} /> Eng ommabop</span>}
        </span>
        {owned && <span className="course-card__owned"><CheckCircle2 size={14} /> Sizda mavjud</span>}
        <span className="course-card__cover-arrow" aria-hidden="true"><ArrowUpRight size={19} /></span>
      </button>

      <div className="course-card__body">
        <div className="course-card__meta">
          <span><Clock3 size={13} /> {course.level || 'Onlayn kurs'}</span>
          <i />
          <span><Play size={12} /> {course.lessons_count} ta dars</span>
          <i />
          <span><FileText size={12} /> {course.materials_count} material</span>
        </div>

        <h3>
          <button type="button" onClick={() => onOpenCourse(course)}>{course.title}</button>
        </h3>
        <p className="course-card__subtitle">{course.subtitle}</p>

        {course.outcomes?.length > 0 && (
          <ul className="course-card__outcomes">
            {course.outcomes.slice(0, 4).map((item) => (
              <li key={item}><span><Check size={12} strokeWidth={3.2} /></span>{item}</li>
            ))}
          </ul>
        )}

        <div className="course-card__spacer" />

        <div className="course-card__price-row">
          <div className="course-card__price">
            <strong>{formatSom(course.price)}</strong>
            {course.old_price && course.old_price > course.price && <s>{formatSom(course.old_price)}</s>}
          </div>
          {discount > 0 && <span className="course-card__save">−{discount}%</span>}
        </div>

        {featured && !owned ? (
          <VenomButton onClick={() => onBuy(course)} icon={<ArrowRight size={18} />} className="venom-wrap--block">
            Sotib olish
          </VenomButton>
        ) : (
          <button
            type="button"
            className={`btn btn--lg btn--full course-card__cta ${
              featured ? 'btn--dark' : owned ? 'btn--lime' : 'btn--paper'
            }`}
            onClick={() => (owned ? onOpenPlayer(course) : onBuy(course))}
          >
            {owned ? (<><Play size={16} fill="currentColor" /> Kursni boshlash</>) : (<>Sotib olish <ArrowRight size={17} /></>)}
          </button>
        )}
        <button type="button" className="course-card__more" onClick={() => onOpenCourse(course)}>
          Dastur va batafsil ma’lumot <ArrowUpRight size={15} />
        </button>
      </div>
    </motion.article>
  );
}

function CourseSkeleton() {
  return (
    <div className="course-card course-card--skeleton" aria-hidden="true">
      <div className="skeleton skeleton--cover" />
      <div className="course-card__body">
        <div className="skeleton skeleton--line" style={{ width: '48%' }} />
        <div className="skeleton skeleton--title" style={{ width: '82%' }} />
        <div className="skeleton skeleton--line" style={{ width: '100%' }} />
        <div className="skeleton skeleton--line" style={{ width: '90%' }} />
        <div className="skeleton skeleton--line" style={{ width: '70%' }} />
        <div className="skeleton skeleton--btn" />
      </div>
    </div>
  );
}

function LessonCard({ lesson, index, onOpenLesson }) {
  return (
    <motion.article
      className="lesson-card"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
    >
      <button
        type="button"
        className="lesson-card__media"
        onClick={() => onOpenLesson(lesson)}
        aria-label={`${lesson.title} darsini ko‘rish`}
      >
        <Cover src={lesson.cover} alt={lesson.title} className="lesson-card__img" letter="P" />
        <span className="lesson-card__shade" aria-hidden="true" />
        <span className="lesson-card__play"><Play size={18} fill="currentColor" /></span>
        {lesson.duration && <span className="lesson-card__duration"><Clock3 size={12} /> {lesson.duration}</span>}
      </button>
      <div className="lesson-card__body">
        <span className="mini-kicker mini-kicker--lime">Bepul dars · {formatDate(lesson.created_at).split(' ').slice(0, 2).join(' ')}</span>
        <h4><button type="button" onClick={() => onOpenLesson(lesson)}>{lesson.title}</button></h4>
        <p>{lesson.description}</p>
        <div className="lesson-card__foot">
          {lesson.material ? (
            <span className="lesson-card__mat"><Download size={13} /> {lesson.material.title}</span>
          ) : <span />}
          <button type="button" className="text-link text-link--light" onClick={() => onOpenLesson(lesson)}>
            Darsni ko‘rish <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </motion.article>
  );
}

export default function CoursesSection({
  courses = [], loading = false, lessons = [], lessonsLoading = false,
  onOpenCourse, onBuy, onOpenPlayer, onOpenLesson,
}) {
  return (
    <section className="courses" id="kurslar">
      <div className="courses__glow" aria-hidden="true" />
      <div className="courses__grid-bg" aria-hidden="true" />
      <div className="container">
        <div className="courses__head">
          <div>
            <Reveal><span className="eyebrow eyebrow--light"><i>03</i> Kurslar</span></Reveal>
            <Reveal delay={0.05}>
              <h2 className="section-title section-title--light">
                Bilimni <em>daromadga</em><br />aylantiring.
              </h2>
            </Reveal>
          </div>
          <Reveal delay={0.12} className="courses__head-side">
            <p>
              Ortiqcha nazariyasiz, amaliyotga asoslangan kurslar. Har bir darsni real loyihada qo‘llaysiz,
              yakunida esa portfoliosini ko‘rsatishingiz mumkin bo‘ladi.
            </p>
            <div className="courses__facts">
              <span><strong>{loading ? '—' : courses.length}</strong> ta kurs</span>
              <span><strong>{courses.reduce((sum, c) => sum + (c.videos?.length || 0), 0) || '—'}</strong> ta video dars</span>
              <span><strong>100%</strong> amaliyot</span>
            </div>
          </Reveal>
        </div>

        {loading ? (
          <div className="courses__grid">
            {[0, 1, 2].map((i) => <CourseSkeleton key={i} />)}
          </div>
        ) : courses.length === 0 ? (
          <div className="empty-state empty-state--dark">
            <span className="empty-state__icon"><Sparkles size={26} /></span>
            <h3>Kurslar tez orada qo‘shiladi</h3>
            <p>Yangi kurslar tayyorlanmoqda. Telegram orqali birinchi bo‘lib xabar toping.</p>
          </div>
        ) : (
          <div className="courses__grid">
            {courses.map((course, index) => (
              <CourseCard
                key={course.id}
                course={course}
                index={index}
                onOpenCourse={onOpenCourse}
                onBuy={onBuy}
                onOpenPlayer={onOpenPlayer}
              />
            ))}
          </div>
        )}

        <Reveal className="courses__perks" delay={0.05}>
          {PERKS.map((perk) => (
            <div key={perk.title} className="perk">
              <span className="perk__icon">{perk.icon}</span>
              <div>
                <strong>{perk.title}</strong>
                <p>{perk.text}</p>
              </div>
            </div>
          ))}
        </Reveal>

        <div className="free" id="bepul-darslar">
          <div className="free__head">
            <div>
              <Reveal><span className="eyebrow eyebrow--light"><i>+</i> Bepul darsliklar</span></Reveal>
              <Reveal delay={0.05}>
                <h3 className="free__title">Avval <em>bepul</em> sinab ko‘ring.</h3>
              </Reveal>
            </div>
            <Reveal delay={0.1} className="free__head-text">
              <p>Kurslar qanday o‘tishini bilmoqchimisiz? Bir nechta to‘liq darsni va foydali materiallarni tekinga ochib qo‘ydim.</p>
            </Reveal>
          </div>

          {lessonsLoading ? (
            <div className="free__grid">
              {[0, 1].map((i) => <div key={i} className="lesson-card lesson-card--skeleton" aria-hidden="true" />)}
            </div>
          ) : lessons.length === 0 ? (
            <div className="empty-state empty-state--dark">
              <span className="empty-state__icon"><Play size={24} /></span>
              <h3>Bepul darslar tayyorlanmoqda</h3>
              <p>Tez orada bu yerda yangi bepul darsliklar paydo bo‘ladi.</p>
            </div>
          ) : (
            <div className="free__grid">
              {lessons.map((lesson, index) => (
                <LessonCard key={lesson.id} lesson={lesson} index={index} onOpenLesson={onOpenLesson} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
