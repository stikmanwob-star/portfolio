import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight, CheckCircle2, Clock3, Download, FileText, Lock, Play, ShieldCheck,
} from 'lucide-react';
import Modal from './Modal.jsx';
import { formatSom, formatBytes } from '../lib/format.js';

export default function PlayerModal({ open, course, onClose, onBuy }) {
  const [activeId, setActiveId] = useState(null);

  const firstUnlocked = useMemo(() => {
    if (!course) return null;
    const list = course.videos || [];
    return (list.find((v) => !v.locked) || list[0])?.id ?? null;
  }, [course]);

  useEffect(() => {
    if (open) setActiveId(firstUnlocked);
  }, [open, firstUnlocked, course?.id]);

  if (!course) return null;

  const videos = course.videos || [];
  const materials = course.materials || [];
  const activeVideo = videos.find((v) => v.id === activeId) || null;
  const hasAccess = course.has_access;

  return (
    <Modal open={open} onClose={onClose} panelClassName="player-modal" labelledBy="player-title">
      <div className="player">
        <aside className="player__side">
          <div className="player__side-head">
            <span className="mini-kicker mini-kicker--light">Kurs dasturi</span>
            <h3 id="player-title">{course.title}</h3>
            <div className="player__access">
              {hasAccess ? (
                <span className="access-pill access-pill--lime"><CheckCircle2 size={14} /> To‘liq kirish ochiq</span>
              ) : (
                <span className="access-pill"><Play size={13} /> Bepul sinov rejimi</span>
              )}
            </div>
          </div>

          <div className="player__side-scroll">
            <div className="player__list-label">
              <span>Video darslar</span>
              <span>{videos.length}</span>
            </div>
            <div className="player__lessons">
              {videos.map((video, index) => {
                const unlocked = !video.locked;
                const isActive = video.id === activeId;
                return (
                  <button
                    key={video.id}
                    type="button"
                    disabled={!unlocked}
                    className={`player-lesson ${isActive ? 'is-active' : ''} ${unlocked ? '' : 'is-locked'}`}
                    onClick={() => setActiveId(video.id)}
                  >
                    <span className="player-lesson__icon">
                      {unlocked ? <Play size={14} fill="currentColor" /> : <Lock size={13} />}
                    </span>
                    <span className="player-lesson__text">
                      <small>{String(index + 1).padStart(2, '0')}-dars</small>
                      <strong>{video.title}</strong>
                    </span>
                    <span className="player-lesson__meta">
                      {video.is_preview && <em>Bepul</em>}
                      <span>{video.duration || '—'}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {materials.length > 0 && (
              <>
                <div className="player__list-label player__list-label--mt">
                  <span>Materiallar</span>
                  <span>{materials.length}</span>
                </div>
                <div className="player__materials">
                  {materials.map((mat) => (
                    <div key={mat.id} className={`player-material ${mat.locked ? 'is-locked' : ''}`}>
                      <span className="player-material__icon"><FileText size={16} /></span>
                      <span className="player-material__text">
                        <strong>{mat.title}</strong>
                        <small>{mat.locked ? 'To‘liq kirishda ochiladi' : formatBytes(mat.size)}</small>
                      </span>
                      {mat.locked ? (
                        <Lock size={15} />
                      ) : (
                        <a href={mat.url} className="player-material__dl" aria-label={`${mat.title} faylini yuklab olish`}>
                          <Download size={16} />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {!hasAccess && (
            <div className="player__side-cta">
              <div>
                <strong>To‘liq kursni oching</strong>
                <span>{formatSom(course.price)} · umrbod kirish</span>
              </div>
              <button type="button" className="btn btn--lime btn--md" onClick={() => onBuy(course)}>
                Sotib olish <ArrowRight size={16} />
              </button>
            </div>
          )}
        </aside>

        <main className="player__main">
          <div className="player__stage">
            {activeVideo && !activeVideo.locked && activeVideo.src ? (
              <video
                key={activeVideo.id}
                className="player__video"
                src={activeVideo.src}
                poster={course.cover}
                controls
                playsInline
                preload="metadata"
              />
            ) : (
              <div className="player__locked">
                <span className="player__locked-icon"><Lock size={26} /></span>
                <h3>Bu dars to‘liq kurs uchun</h3>
                <p>Bepul sinov darslarini chap tomondagi ro‘yxatdan ko‘rishingiz mumkin. Qolgan barcha darslar kursga yozilgach ochiladi.</p>
                <button type="button" className="btn btn--lime btn--md" onClick={() => onBuy(course)}>
                  Kursni ochish — {formatSom(course.price)}
                </button>
              </div>
            )}
          </div>

          <div className="player__info">
            <div className="player__info-head">
              <div>
                <span className="mini-kicker mini-kicker--light">
                  {activeVideo?.is_preview ? 'Bepul sinov darsi' : 'Hozir o‘qiyapsiz'}
                </span>
                <h2>{activeVideo?.title || 'Darsni tanlang'}</h2>
              </div>
              {activeVideo?.duration && <span className="player__duration"><Clock3 size={15} /> {activeVideo.duration}</span>}
            </div>
            <p>{course.subtitle}</p>
            <div className="player__note">
              <ShieldCheck size={17} />
              <span>
                {hasAccess
                  ? 'Bu kurs sizning kutubxonangizda saqlanadi. Videolarni istalgan vaqtda qayta ko‘rishingiz mumkin.'
                  : 'Sinov darslari bilan tanishing. To‘liq dastur, materiallar va yakuniy loyihalar kurs ochilgach taqdim etiladi.'}
              </span>
            </div>
          </div>
        </main>
      </div>
    </Modal>
  );
}
