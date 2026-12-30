import { motion, useReducedMotion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, Code2, Sparkles, Star } from 'lucide-react';
import Hero3D from './Hero3D.jsx';
import VenomButton from './VenomButton.jsx';

const lineVariants = {
  hidden: { y: '112%' },
  show: (i) => ({
    y: '0%',
    transition: { duration: 0.95, delay: 0.12 + i * 0.1, ease: [0.22, 1, 0.36, 1] },
  }),
};

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  show: (delay = 0) => ({
    opacity: 1, y: 0, transition: { duration: 0.75, delay, ease: [0.22, 1, 0.36, 1] },
  }),
};

const CLIENTS = [
  { initials: 'AK', tone: 'c1' },
  { initials: 'MR', tone: 'c2' },
  { initials: 'SB', tone: 'c3' },
  { initials: 'JY', tone: 'c4' },
];

export default function Hero() {
  const reduce = useReducedMotion();
  const anim = (variant, delay) => (reduce ? { opacity: 1, y: 0 } : { variants: variant, initial: 'hidden', animate: 'show', custom: delay });

  return (
    <section className="hero" id="top">
      <div className="hero__backdrop" aria-hidden="true" />
      <div className="container hero__grid">
        <div className="hero__copy">
          <motion.div
            className="hero__badge"
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="status-dot" />
            <span>Yangi loyihalar uchun ochiq</span>
            <i />
            <span className="hero__badge-year">2026</span>
          </motion.div>

          <h1 className="hero__title">
            <span className="hero__line">
              <motion.span className="hero__line-inner" {...anim(lineVariants, 0)}>
                G‘oyalarni raqamli
              </motion.span>
            </span>
            <span className="hero__line hero__line--accent">
              <motion.span className="hero__line-inner" {...anim(lineVariants, 1)}>
                <span className="hero__em-wrap">
                  <em>mahsulotga</em>
                  <svg className="hero__squiggle" viewBox="0 0 320 18" preserveAspectRatio="none" aria-hidden="true">
                    <motion.path
                      d="M4 12 C 58 3, 120 16, 184 9 S 272 4, 316 11"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                      initial={reduce ? false : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 1.1, delay: 0.85, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </svg>
                </span>
                <span className="hero__dot" aria-hidden="true" />
              </motion.span>
            </span>
            <span className="hero__line">
              <motion.span className="hero__line-inner" {...anim(lineVariants, 2)}>
                aylantiraman.
              </motion.span>
            </span>
          </h1>

          <motion.p className="hero__lead" {...anim(fadeUp, 0.5)}>
            Men Javohir — <strong>3 yillik tajribaga ega dasturchi</strong> va mentor. G‘oyangizni tez, chiroyli va
            tushunarli raqamli mahsulotga aylantiraman. Bilimimni esa amaliy kurslarda ulashaman.
          </motion.p>

          <motion.div className="hero__actions" {...anim(fadeUp, 0.62)}>
            <VenomButton href="#kurslar" icon={<ArrowDownRight size={18} />} size="lg">
              Kursni tanlash
            </VenomButton>
            <a href="#portfolio" className="hero__link">
              <span className="hero__link-icon"><ArrowUpRight size={18} /></span>
              <span>
                <small>Ishlarim bilan tanishing</small>
                Portfolioni ko‘rish
              </span>
            </a>
          </motion.div>

          <motion.div className="hero__proof" {...anim(fadeUp, 0.76)}>
            <div className="avatar-stack" aria-hidden="true">
              {CLIENTS.map((client) => (
                <span key={client.initials} className={`avatar-stack__item avatar-stack__item--${client.tone}`}>
                  {client.initials}
                </span>
              ))}
              <span className="avatar-stack__more">+</span>
            </div>
            <div className="hero__proof-text">
              <div className="hero__stars" aria-label="5 yulduzli baho">
                {[0, 1, 2, 3, 4].map((i) => <Star key={i} size={13} fill="currentColor" strokeWidth={0} />)}
                <span>4.9 / 5</span>
              </div>
              <p><strong>20+ mamnun mijoz</strong> O‘zbekistonda va xorijda</p>
            </div>
          </motion.div>
        </div>

        <div className="hero__visual">
          <div className="hero__glow" aria-hidden="true" />
          <div className="hero__dots" aria-hidden="true" />
          <div className="hero__stage">
            <Hero3D />
          </div>

          <motion.div
            className="float-card float-card--exp"
            initial={reduce ? false : { opacity: 0, y: 24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.85, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="float-card__inner">
              <span className="float-card__icon"><Sparkles size={17} /></span>
              <div>
                <strong>3+ yil</strong>
                <small>amaliy tajriba</small>
              </div>
            </div>
          </motion.div>

          <motion.div
            className="float-card float-card--now"
            initial={reduce ? false : { opacity: 0, y: 24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 1.0, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="float-card__inner">
              <span className="float-card__pulse" />
              <div>
                <small>Hozir ishlayapman</small>
                <strong>AI kontent studiyasi ustida</strong>
              </div>
              <Code2 size={16} className="float-card__code" />
            </div>
          </motion.div>

          <motion.div
            className="hero__orbit"
            initial={reduce ? false : { opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 1.05, ease: [0.22, 1, 0.36, 1] }}
            aria-hidden="true"
          >
            <svg viewBox="0 0 140 140" className="hero__orbit-ring">
              <defs>
                <path id="orbit-circle" d="M 70,70 m -50,0 a 50,50 0 1,1 100,0 a 50,50 0 1,1 -100,0" />
              </defs>
              <text>
                <textPath href="#orbit-circle" startOffset="0%">
                  DASTURCHI · MENTOR · 3 YIL ·
                </textPath>
              </text>
            </svg>
            <span className="hero__orbit-center"><ArrowDownRight size={22} /></span>
          </motion.div>

          <motion.div
            className="hero__stack"
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1.15 }}
          >
            <span className="status-dot status-dot--sm" /> React · Node.js · Three.js
          </motion.div>
        </div>
      </div>

      <motion.a
        href="#about"
        className="hero__scroll"
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.4, duration: 0.6 }}
        aria-label="Pastga suring"
      >
        <span className="hero__scroll-line"><i /></span>
        Pastga suring
      </motion.a>
    </section>
  );
}
