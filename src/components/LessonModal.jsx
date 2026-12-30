import { Clock3, Download, FileText, Gift, PlayCircle } from 'lucide-react';
import Modal from './Modal.jsx';
import { formatBytes } from '../lib/format.js';

export default function LessonModal({ open, lesson, onClose }) {
  if (!lesson) return null;
  return (
    <Modal open={open} onClose={onClose} panelClassName="lesson-modal" labelledBy="lesson-modal-title">
      {lesson && (
        <div className="lesson-modal__inner" key={lesson.id}>
          <div className="lesson-modal__video">
            {lesson.video_src ? (
              <video
                key={lesson.id}
                src={lesson.video_src}
                poster={lesson.cover}
                controls
                playsInline
                preload="metadata"
              />
            ) : (
              <div className="lesson-modal__novideo">
                <PlayCircle size={36} />
                <span>Video tez orada qo‘shiladi</span>
              </div>
            )}
          </div>

          <div className="lesson-modal__body">
            <div className="lesson-modal__main">
              <div className="lesson-modal__chips">
                <span className="pill pill--lime"><Gift size={13} /> Bepul dars</span>
                {lesson.duration && <span className="lesson-modal__dur"><Clock3 size={13} /> {lesson.duration}</span>}
              </div>
              <h2 id="lesson-modal-title">{lesson.title}</h2>
              <p>{lesson.description}</p>
            </div>

            {lesson.material && (
              <div className="lesson-modal__material">
                <span className="lesson-modal__material-icon"><FileText size={20} /></span>
                <div>
                  <small>Dars materiali</small>
                  <strong>{lesson.material.title}</strong>
                  <span>{lesson.material.file_name} · {formatBytes(lesson.material.size)}</span>
                </div>
                <a className="btn btn--dark btn--md" href={lesson.material.url}>
                  <Download size={16} /> Yuklab olish
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
