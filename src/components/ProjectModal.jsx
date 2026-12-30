import {
  ArrowUpRight, CalendarDays, Download, FolderLock, Lock, Send, Tag, UserRound,
} from 'lucide-react';
import Modal from './Modal.jsx';
import { formatBytes, formatNumber } from '../lib/format.js';

export default function ProjectModal({ open, project, onClose }) {
  if (!project) return null;
  const downloadable = project.downloadable && project.download_url;

  return (
    <Modal open={open} onClose={onClose} panelClassName="project-modal" labelledBy="project-modal-title">
      {project && (
        <div className="project-modal__inner" key={project.id}>
          <div className="project-modal__cover">
            <img src={project.cover} alt={project.title} />
            <div className="project-modal__cover-shade" />
            <div className="project-modal__chips">
              <span className="chip chip--glass">{project.category}</span>
              <span className="chip chip--glass">{project.year}</span>
            </div>
          </div>

          <div className="project-modal__body">
            <div className="project-modal__main">
              <span className="mini-kicker">Loyiha keysi</span>
              <h2 id="project-modal-title">{project.title}</h2>
              <p className="project-modal__desc">{project.description}</p>

              <div className="project-modal__meta">
                <div>
                  <span><UserRound size={15} /> Mijoz</span>
                  <strong>{project.client_type || 'Shaxsiy loyiha'}</strong>
                </div>
                <div>
                  <span><Tag size={15} /> Yo‘nalish</span>
                  <strong>{project.category}</strong>
                </div>
                <div>
                  <span><CalendarDays size={15} /> Yil</span>
                  <strong>{project.year}</strong>
                </div>
              </div>

              {project.tags?.length > 0 && (
                <div className="tag-row">
                  {project.tags.map((tag) => <span key={tag} className="tag">{tag}</span>)}
                </div>
              )}
            </div>

            <aside className={`project-access ${downloadable ? 'is-open' : 'is-locked'}`}>
              <span className="project-access__icon">
                {downloadable ? <Download size={24} /> : <FolderLock size={24} />}
              </span>
              <span className="mini-kicker">{downloadable ? 'Yuklab olish mumkin' : 'Faqat ko‘rish uchun'}</span>
              <h3>{downloadable ? 'Loyiha fayli tayyor' : 'Yopiq tijorat loyihasi'}</h3>
              {downloadable ? (
                <>
                  <p>
                    Manba faylni to‘g‘ridan-to‘g‘ri yuklab oling va loyiha tuzilishi bilan tanishing.
                  </p>
                  <div className="project-access__file">
                    <strong>{project.file_name || 'loyiha-fayli'}</strong>
                    <span>{formatBytes(project.file_size)} · {formatNumber(project.downloads)} marta yuklangan</span>
                  </div>
                  <a className="btn btn--dark btn--lg btn--full" href={project.download_url}>
                    <Download size={17} /> Yuklab olish
                  </a>
                  {project.demo_url && (
                    <a className="btn btn--ghost btn--md btn--full" href={project.demo_url} target="_blank" rel="noreferrer">
                      Demonni ko‘rish <ArrowUpRight size={16} />
                    </a>
                  )}
                </>
              ) : (
                <>
                  <p>
                    Bu loyihaning manba kodi va dizayn fayllari mijoz bilan kelishuvga ko‘ra yopiq. Faqat loyiha tavsifi bilan tanishishingiz mumkin.
                  </p>
                  <div className="project-access__locked-note">
                    <Lock size={15} /> Fayllar yuklab olish uchun mavjud emas
                  </div>
                  <a className="btn btn--lime btn--lg btn--full" href="https://t.me/Javohuzyt" target="_blank" rel="noreferrer">
                    <Send size={16} /> Shu kabi loyiha kerakmi?
                  </a>
                </>
              )}
            </aside>
          </div>
        </div>
      )}
    </Modal>
  );
}
