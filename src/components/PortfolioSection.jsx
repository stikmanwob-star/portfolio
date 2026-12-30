import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight, ArrowUpRight, Download, FolderLock, Lock, SlidersHorizontal,
} from 'lucide-react';
import Reveal from './Reveal.jsx';
import Cover from './Cover.jsx';
import { formatBytes, formatNumber } from '../lib/format.js';

const FILTERS = [
  { id: 'all', label: 'Barchasi' },
  { id: 'downloadable', label: 'Yuklab olish mumkin' },
  { id: 'locked', label: 'Faqat ko‘rish' },
];

function ProjectCard({ project, index, wide, onOpen }) {
  const open = project.downloadable && project.download_url;
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 22, scale: 0.975 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`project-card ${wide ? 'project-card--wide' : ''} ${open ? 'is-open' : 'is-locked'}`}
    >
      <button
        type="button"
        className="project-card__media"
        onClick={() => onOpen(project)}
        aria-label={`${project.title} loyihasi haqida batafsil`}
      >
        <Cover src={project.cover} alt={`${project.title} loyihasi`} className="project-card__img" letter={project.title?.[0] || 'J'} />
        <span className="project-card__shade" aria-hidden="true" />
        <span className="project-card__index">{String(index + 1).padStart(2, '0')}</span>
        <span className={`project-card__type ${open ? 'is-open' : 'is-locked'}`}>
          {open ? <Download size={13} /> : <Lock size={12} />}
          {open ? 'Yuklab olish mumkin' : 'Faqat ko‘rish'}
        </span>
        <span className="project-card__hover-arrow" aria-hidden="true"><ArrowUpRight size={20} /></span>
      </button>

      <div className="project-card__body">
        <div className="project-card__meta">
          <span>{project.category || 'Loyiha'}</span>
          <i />
          <span>{project.year}</span>
        </div>
        <h3>
          <button type="button" onClick={() => onOpen(project)}>{project.title}</button>
        </h3>
        <p className="project-card__desc">{project.description}</p>

        {project.tags?.length > 0 && (
          <div className="tag-row">
            {project.tags.map((tag) => <span key={tag} className="tag">{tag}</span>)}
          </div>
        )}

        <div className="project-card__foot">
          {open ? (
            <>
              <a className="btn btn--dark btn--sm project-card__dl" href={project.download_url} download>
                <Download size={15} /> Yuklab olish
              </a>
              <button type="button" className="text-link" onClick={() => onOpen(project)}>
                Batafsil <ArrowRight size={15} />
              </button>
              <span className="project-card__file">
                {formatBytes(project.file_size)} · {formatNumber(project.downloads)} yuklama
              </span>
            </>
          ) : (
            <>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => onOpen(project)}>
                <FolderLock size={15} /> Keysni ko‘rish
              </button>
              <span className="project-card__file"><Lock size={12} /> Manba kodi yopiq</span>
            </>
          )}
        </div>
      </div>
    </motion.article>
  );
}

function SkeletonCard({ wide }) {
  return (
    <div className={`project-card project-card--skeleton ${wide ? 'project-card--wide' : ''}`} aria-hidden="true">
      <div className="skeleton project-skeleton__media" />
      <div className="project-card__body">
        <div className="skeleton skeleton--line" style={{ width: '32%' }} />
        <div className="skeleton skeleton--title" style={{ width: '62%' }} />
        <div className="skeleton skeleton--line" style={{ width: '100%' }} />
        <div className="skeleton skeleton--line" style={{ width: '84%' }} />
        <div className="skeleton skeleton--pill" style={{ width: '45%' }} />
      </div>
    </div>
  );
}

export default function PortfolioSection({ projects = [], loading = false, onOpenProject }) {
  const [filter, setFilter] = useState('all');

  const counts = useMemo(() => ({
    all: projects.length,
    downloadable: projects.filter((p) => p.downloadable && p.download_url).length,
    locked: projects.filter((p) => !(p.downloadable && p.download_url)).length,
  }), [projects]);

  const visible = useMemo(() => projects.filter((project) => {
    if (filter === 'downloadable') return project.downloadable && project.download_url;
    if (filter === 'locked') return !(project.downloadable && project.download_url);
    return true;
  }), [projects, filter]);

  return (
    <section className="portfolio section" id="portfolio">
      <div className="container">
        <div className="portfolio__head">
          <div>
            <Reveal><span className="eyebrow"><i>02</i> Shaxsiy portfolio</span></Reveal>
            <Reveal delay={0.05}>
              <h2 className="section-title">Tanlangan <em>ishlarim</em>.</h2>
            </Reveal>
          </div>
          <Reveal delay={0.12} className="portfolio__head-side">
            <p>
              Har bir loyiha — real muammoga berilgan javob. Ba’zilarini yuklab olib o‘rganishingiz mumkin,
              ba’zilari esa mijoz bilan kelishuvga ko‘ra faqat ko‘rish uchun ochiq.
            </p>
            <div className="portfolio__filters" role="tablist" aria-label="Portfolio filtri">
              <span className="portfolio__filters-icon"><SlidersHorizontal size={15} /></span>
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.id}
                  className={`filter-pill ${filter === item.id ? 'is-active' : ''}`}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                  <span>{counts[item.id]}</span>
                </button>
              ))}
            </div>
          </Reveal>
        </div>

        {loading ? (
          <div className="portfolio__grid">
            <SkeletonCard wide />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : visible.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state__icon"><FolderLock size={26} /></span>
            <h3>Bu bo‘limda hozircha loyihalar yo‘q</h3>
            <p>Yangi ishlar tez orada shu yerda paydo bo‘ladi.</p>
          </div>
        ) : (
          <motion.div layout className="portfolio__grid">
            <AnimatePresence mode="popLayout" initial={false}>
              {visible.map((project, index) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  index={index}
                  wide={filter === 'all' && index === 0}
                  onOpen={onOpenProject}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        )}

        <Reveal className="portfolio__note" delay={0.08}>
          <span className="portfolio__note-mark">i</span>
          <p>
            <strong>Yuklab olish mumkin</strong> belgisi bor loyihalar faylini to‘g‘ridan-to‘g‘ri olishingiz mumkin.
            <strong> Faqat ko‘rish</strong> turidagi loyihalarda yuklab olish tugmasi umuman ko‘rinmaydi — ularni admin panelda men turini o‘zgartiraman.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
