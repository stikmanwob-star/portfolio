import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Music2, Pause, Play, Volume1, X } from 'lucide-react';
import { ambientEngine, MUSIC_TRACKS } from '../lib/ambient.js';
import { useToast } from '../context/ToastContext.jsx';

const TRACK_KEY = 'javohir_music_track';
const VOLUME_KEY = 'javohir_music_volume';

export default function MusicWidget() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [trackId, setTrackId] = useState(() => {
    try { return localStorage.getItem(TRACK_KEY) || MUSIC_TRACKS[0].id; } catch { return MUSIC_TRACKS[0].id; }
  });
  const [volume, setVolume] = useState(() => {
    try {
      const raw = localStorage.getItem(VOLUME_KEY);
      const n = raw === null ? 0.6 : Number(raw);
      return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.6;
    } catch { return 0.6; }
  });
  const rootRef = useRef(null);
  const current = MUSIC_TRACKS.find((t) => t.id === trackId) || MUSIC_TRACKS[0];

  useEffect(() => {
    ambientEngine.setVolume(volume);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => () => {
    ambientEngine.stop();
  }, []);

  async function togglePlay() {
    if (busy) return;
    if (playing) {
      ambientEngine.stop();
      setPlaying(false);
      return;
    }
    try {
      setBusy(true);
      await ambientEngine.start(trackId);
      setPlaying(true);
    } catch (error) {
      toast.push(error.message || 'Musiqani ishga tushirib bo‘lmadi', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function chooseTrack(id) {
    setTrackId(id);
    try { localStorage.setItem(TRACK_KEY, id); } catch { /* ignore */ }
    if (playing) {
      try {
        await ambientEngine.start(id);
      } catch (error) {
        toast.push(error.message || 'Musiqa o‘tmadi', 'error');
        setPlaying(false);
      }
    }
  }

  function changeVolume(next) {
    const v = Math.max(0, Math.min(1, Number(next)));
    setVolume(v);
    ambientEngine.setVolume(v);
    try { localStorage.setItem(VOLUME_KEY, String(v)); } catch { /* ignore */ }
  }

  return (
    <div className="music" ref={rootRef}>
      <button
        type="button"
        className={`music__trigger ${playing ? 'is-playing' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={playing ? 'Musiqa pleyerini ochish — hozir ijro etilmoqda' : 'Musiqa pleyerini ochish'}
      >
        <span className="music__icon"><Music2 size={16} strokeWidth={2.2} /></span>
        <span className="music__label">Musiqa</span>
        <span className={`music__eq ${playing ? 'is-on' : ''}`} aria-hidden="true">
          <i /><i /><i /><i />
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="music__panel"
            role="dialog"
            aria-label="Fon musiqa pleyeri"
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="music__head">
              <div>
                <span className="mini-kicker">Fon musiqasi</span>
                <h4>Ish jarayoni uchun saundtrek</h4>
              </div>
              <button type="button" className="icon-btn icon-btn--sm" onClick={() => setOpen(false)} aria-label="Pleyerni yopish">
                <X size={16} />
              </button>
            </div>

            <div className="music__tracks">
              {MUSIC_TRACKS.map((track) => {
                const active = track.id === trackId;
                return (
                  <button
                    key={track.id}
                    type="button"
                    className={`music-track ${active ? 'is-active' : ''}`}
                    onClick={() => chooseTrack(track.id)}
                    aria-pressed={active}
                  >
                    <span className="music-track__dot" style={{ background: track.color }} />
                    <span className="music-track__text">
                      <strong>{track.name}</strong>
                      <small>{track.note}</small>
                    </span>
                    <span className="music-track__state">
                      {active && playing ? <span className="eq eq--dark is-on"><i /><i /><i /></span> : <Play size={14} fill="currentColor" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="music__controls">
              <button type="button" className="music__play" onClick={togglePlay} disabled={busy} aria-label={playing ? 'To‘xtatish' : 'Ijro etish'}>
                {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
              </button>
              <div className="music__now">
                <strong>{current.name}</strong>
                <span>{playing ? 'Hozir ijro etilmoqda' : 'Boshlash uchun bosing'}</span>
              </div>
              <div className="music__volume">
                <Volume1 size={16} />
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={volume}
                  onChange={(e) => changeVolume(e.target.value)}
                  aria-label="Ovoz balandligi"
                />
              </div>
            </div>
            <p className="music__foot">Brauzerda jonli yaratiladi — hech qanday fayl yuklab olinmaydi.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
