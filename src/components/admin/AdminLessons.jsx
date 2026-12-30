import { useEffect, useRef, useState } from 'react';
import {
  Clock3, FileText, Gift, Globe, ImagePlus, Link2, Pencil, PlayCircle, Plus, Save,
  Trash2, Upload, X,
} from 'lucide-react';
import AdminDrawer from './AdminDrawer.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import Modal from '../Modal.jsx';
import Cover from '../Cover.jsx';
import { api, uploadToLibrary } from '../../lib/api.js';
import { formatBytes, formatDate } from '../../lib/format.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function AdminLessons({ token, lessons = [], loading = false, onChanged, quickCreate = 0 }) {
  const toast = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editorKey, setEditorKey] = useState(0);
  const [confirm, setConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [preview, setPreview] = useState(null);
  const lastQuick = useRef(quickCreate);

  function openNew() {
    setEditing(null);
    setEditorKey((k) => k + 1);
    setDrawerOpen(true);
  }

  function openEdit(lesson) {
    setEditing(lesson);
    setEditorKey((k) => k + 1);
    setDrawerOpen(true);
  }

  useEffect(() => {
    if (quickCreate && quickCreate !== lastQuick.current) {
      lastQuick.current = quickCreate;
      openNew();
    }
  }, [quickCreate]);

  async function handleDelete() {
    if (!confirm || deleting) return;
    setDeleting(true);
    try {
      const res = await api(`/api/admin/free-lessons/${confirm.id}`, { method: 'DELETE', token });
      toast.push(res?.message || 'Bepul darslik o‘chirildi');
      setConfirm(null);
      onChanged?.();
    } catch (error) {
      toast.push(error.message || 'Darslikni o‘chirib bo‘lmadi', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="adm-page">
      <div className="adm-page__bar">
        <div className="adm-page__bar-text">
          <strong>{lessons.length} ta bepul darslik</strong>
          <span>Bu darslar ro‘yxatdan o‘tmasdan ham ko‘riladi va yuklab olinadi.</span>
        </div>
        <button type="button" className="adm-btn adm-btn--primary" onClick={openNew}>
          <Plus size={16} /> Yangi bepul dars qo‘shish
        </button>
      </div>

      {loading && lessons.length === 0 ? (
        <div className="adm-lessons">
          {[0, 1, 2].map((i) => <div key={i} className="adm-lesson-card adm-row--skeleton skeleton" />)}
        </div>
      ) : lessons.length === 0 ? (
        <div className="adm-empty">
          <span className="adm-empty__icon"><Gift size={26} /></span>
          <h3>Hali bepul darsliklar yo‘q</h3>
          <p>Bepul dars qo‘shib, saytga tashrif buyuruvchilarga kurslaringiz sifati bilan tanishish imkonini bering.</p>
          <button type="button" className="adm-btn adm-btn--primary" onClick={openNew}>
            <Plus size={16} /> Yangi bepul dars qo‘shish
          </button>
        </div>
      ) : (
        <div className="adm-lessons">
          {lessons.map((lesson) => {
            const pub = lesson.public || {};
            return (
              <article key={lesson.id} className="adm-lesson-card">
                <div className="adm-lesson-card__media">
                  <Cover src={lesson.cover} alt={lesson.title} letter="B" />
                  <span className="adm-lesson-card__shade" />
                  <button
                    type="button"
                    className="adm-lesson-card__play"
                    onClick={() => setPreview(lesson)}
                    aria-label={`${lesson.title} darsini ko‘rish`}
                  >
                    <PlayCircle size={34} />
                  </button>
                  {lesson.duration && <span className="adm-lesson-card__dur"><Clock3 size={12} /> {lesson.duration}</span>}
                </div>
                <div className="adm-lesson-card__body">
                  <span className="mini-kicker">{formatDate(lesson.created_at)}</span>
                  <h4>{lesson.title}</h4>
                  <p>{lesson.description || 'Tavsif kiritilmagan'}</p>
                  <div className="adm-lesson-card__meta">
                    <span><Globe size={13} /> {lesson.video_file ? 'Video fayl' : 'Video havola'}</span>
                    {pub.material ? (
                      <span className="is-ok"><FileText size={13} /> {pub.material.title}</span>
                    ) : (
                      <span><FileText size={13} /> Material yo‘q</span>
                    )}
                  </div>
                </div>
                <div className="adm-lesson-card__foot">
                  <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setPreview(lesson)}>
                    <PlayCircle size={15} /> Ko‘rish
                  </button>
                  <button type="button" className="adm-btn adm-btn--primary adm-btn--sm" onClick={() => openEdit(lesson)}>
                    <Pencil size={14} /> Tahrirlash
                  </button>
                  <button
                    type="button"
                    className="adm-iconbtn adm-iconbtn--danger adm-iconbtn--sm"
                    onClick={() => setConfirm(lesson)}
                    aria-label={`${lesson.title} darsini o‘chirish`}
                    title="Darsni o‘chirish"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="adm-tip">
        <PlayCircle size={15} />
        <p>
          Bepul darslar bosh sahifadagi «Kurslar» bo‘limining pastida, <strong>«Bepul darsliklar»</strong> blokida chiqadi.
          Video sifatida tashqi havola yoki yuklangan fayldan foydalanishingiz mumkin; material esa ixtiyoriy.
        </p>
      </div>

      <LessonEditor
        key={`${editorKey}-${editing?.id ?? 'new'}`}
        open={drawerOpen}
        lesson={editing}
        token={token}
        onClose={() => setDrawerOpen(false)}
        onSaved={onChanged}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        title="Bepul darslikni o‘chirasizmi?"
        message={confirm ? `«${confirm.title}» darsligi, uning videosi va materiali saytdan olib tashlanadi.` : ''}
        confirmLabel="Darslikni o‘chirish"
        busy={deleting}
        onConfirm={handleDelete}
        onClose={() => setConfirm(null)}
      />

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        panelClassName="adm-preview-modal"
        labelledBy="adm-preview-title"
      >
        {preview && (
          <div className="adm-preview">
            <div className="adm-preview__video">
              {preview.public?.video_src ? (
                <video key={preview.id} src={preview.public.video_src} poster={preview.cover} controls playsInline preload="metadata" />
              ) : (
                <div className="adm-preview__novideo"><PlayCircle size={34} /><span>Video manbasi topilmadi</span></div>
              )}
            </div>
            <div className="adm-preview__body">
              <span className="mini-kicker">Bepul darslik · {formatDate(preview.created_at)}</span>
              <h3 id="adm-preview-title">{preview.title}</h3>
              <p>{preview.description || 'Tavsif kiritilmagan.'}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function LessonEditor({ open, lesson, token, onClose, onSaved }) {
  const toast = useToast();
  const isNew = !lesson?.id;

  const [form, setForm] = useState({
    title: lesson?.title || '',
    description: lesson?.description || '',
    duration: lesson?.duration || '',
    cover: lesson?.cover || '',
  });
  const [videoMode, setVideoMode] = useState(() => (lesson && lesson.video_file && !lesson.video_url ? 'file' : 'url'));
  const [videoUrl, setVideoUrl] = useState(lesson?.video_url || '');
  const [videoFile, setVideoFile] = useState(() => (
    lesson?.video_file ? { file: lesson.video_file, original_name: lesson.video_original_name } : null
  ));
  const [materialTitle, setMaterialTitle] = useState(lesson?.material_title || '');
  const [materialFile, setMaterialFile] = useState(() => (
    lesson?.material_file
      ? { file: lesson.material_file, original_name: lesson.material_original_name, size: lesson.material_size }
      : null
  ));

  const [coverBusy, setCoverBusy] = useState(false);
  const [videoBusy, setVideoBusy] = useState(false);
  const [materialBusy, setMaterialBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const coverRef = useRef(null);
  const videoRef = useRef(null);
  const materialRef = useRef(null);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function uploadCover(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      setError('Muqova uchun faqat rasm fayli yuklang.');
      return;
    }
    setCoverBusy(true);
    setError('');
    try {
      const res = await uploadToLibrary('image', file, token);
      setField('cover', res.url);
      toast.push('Dars muqovasi yuklandi');
    } catch (err) {
      setError(err.message || 'Rasmni yuklab bo‘lmadi');
    } finally {
      setCoverBusy(false);
    }
  }

  async function uploadVideo(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 450 * 1024 * 1024) {
      setError('Video hajmi 450 MB dan oshmasligi kerak.');
      return;
    }
    setVideoBusy(true);
    setError('');
    try {
      const res = await uploadToLibrary('video', file, token);
      setVideoFile(res);
      toast.push('Video fayl yuklandi');
    } catch (err) {
      setError(err.message || 'Videoni yuklab bo‘lmadi');
    } finally {
      setVideoBusy(false);
    }
  }

  async function uploadMaterial(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 80 * 1024 * 1024) {
      setError('Material hajmi 80 MB dan oshmasligi kerak.');
      return;
    }
    setMaterialBusy(true);
    setError('');
    try {
      const res = await uploadToLibrary('file', file, token);
      setMaterialFile(res);
      if (!materialTitle.trim()) setMaterialTitle(file.name.replace(/\.[^.]+$/, ''));
      toast.push('Material fayli yuklandi');
    } catch (err) {
      setError(err.message || 'Materialni yuklab bo‘lmadi');
    } finally {
      setMaterialBusy(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving || coverBusy || videoBusy || materialBusy) return;
    setError('');
    const title = form.title.trim();
    if (title.length < 2) {
      setError('Dars nomini kiriting (kamida 2 ta belgi).');
      return;
    }
    if (videoMode === 'url') {
      if (!/^https?:\/\/\S+$/i.test(videoUrl.trim())) {
        setError('Video havolasi http:// yoki https:// bilan boshlanishi kerak. Yoki «Video fayl» variantini tanlang.');
        return;
      }
    } else if (!videoFile?.file) {
      setError('Video faylni tanlang yoki «Havola (URL)» variantiga o‘ting.');
      return;
    }
    if (materialTitle.trim() && !materialFile?.file) {
      setError('Material nomi kiritilgan, lekin fayl yuklanmagan. Faylni yuklang yoki material nomini bo‘sh qoldiring.');
      return;
    }

    const payload = {
      title,
      description: form.description.trim(),
      duration: form.duration.trim(),
      cover: form.cover.trim(),
      video_url: videoMode === 'url' ? videoUrl.trim() : '',
      video_file: videoMode === 'file' ? (videoFile?.file || '') : '',
      video_original_name: videoMode === 'file' ? (videoFile?.original_name || '') : '',
      material_title: materialFile ? materialTitle.trim() : '',
      material_file: materialFile?.file || '',
      material_original_name: materialFile ? (materialFile.original_name || '') : '',
      material_size: materialFile?.size || 0,
    };

    setSaving(true);
    try {
      const res = isNew
        ? await api('/api/admin/free-lessons', { method: 'POST', token, body: payload })
        : await api(`/api/admin/free-lessons/${lesson.id}`, { method: 'PUT', token, body: payload });
      toast.push(res.message || 'Bepul darslik saqlandi');
      onSaved?.();
      onClose?.();
    } catch (err) {
      setError(err.message || 'Darslikni saqlab bo‘lmadi');
    } finally {
      setSaving(false);
    }
  }

  const busy = saving || coverBusy || videoBusy || materialBusy;

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      closeDisabled={busy}
      subtitle={isNew ? 'Yangi bepul dars' : `Darslik #${lesson.id}`}
      title={isNew ? 'Bepul darslik qo‘shish' : 'Bepul darslikni tahrirlash'}
      width="740px"
    >
      <form className="adm-form" onSubmit={handleSubmit} noValidate>
        <section className="adm-form__section">
          <div className="adm-form__section-head">
            <h4>Dars haqida</h4>
            <span>Saytdagi «Bepul darsliklar» blokida ko‘rinadi</span>
          </div>

          <label className="adm-field">
            <span className="adm-field__label">Dars nomi <em>*</em></span>
            <input
              className="adm-input"
              type="text"
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              placeholder="Masalan: JavaScript asoslari — 1-dars"
              maxLength={160}
            />
          </label>

          <label className="adm-field">
            <span className="adm-field__label">Tavsif</span>
            <textarea
              className="adm-textarea"
              rows={3}
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              placeholder="Bu darsda nimalarni o‘rganasiz?"
              maxLength={1500}
            />
          </label>

          <div className="adm-grid adm-grid--2">
            <label className="adm-field">
              <span className="adm-field__label">Davomiyligi</span>
              <input
                className="adm-input"
                type="text"
                value={form.duration}
                onChange={(e) => setField('duration', e.target.value)}
                placeholder="18:30"
                maxLength={20}
              />
            </label>
            <div className="adm-field">
              <span className="adm-field__label">Muqova rasmi</span>
              <div className="adm-cover-row">
                <div className="adm-cover-row__thumb">
                  <Cover src={form.cover} alt="Dars muqovasi" letter="B" loading="eager" />
                </div>
                <div className="adm-cover-row__controls">
                  <input
                    className="adm-input"
                    type="text"
                    value={form.cover}
                    onChange={(e) => setField('cover', e.target.value)}
                    placeholder="/assets/img/dars.jpg yoki https://..."
                  />
                  <div>
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => coverRef.current?.click()} disabled={coverBusy}>
                      {coverBusy ? <span className="spinner spinner--sm" /> : <ImagePlus size={14} />}
                      Rasm yuklash
                    </button>
                    {form.cover && (
                      <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setField('cover', '')}>
                        <X size={14} /> Tozalash
                      </button>
                    )}
                  </div>
                </div>
                <input ref={coverRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={uploadCover} hidden />
              </div>
            </div>
          </div>
        </section>

        <section className="adm-form__section">
          <div className="adm-form__section-head">
            <h4>Dars videosi <em>*</em></h4>
            <span>Havola kiriting yoki video faylni yuklang</span>
          </div>

          <div className="adm-seg" role="group" aria-label="Video manbasi turi">
            <button type="button" className={videoMode === 'url' ? 'is-active' : ''} onClick={() => setVideoMode('url')}>
              <Globe size={15} /> Havola (URL)
            </button>
            <button type="button" className={videoMode === 'file' ? 'is-active' : ''} onClick={() => setVideoMode('file')}>
              <Upload size={15} /> Video fayl
            </button>
          </div>

          {videoMode === 'url' ? (
            <>
              <span className="adm-input-affix">
                <Link2 size={16} className="adm-input-affix__lead" />
                <input
                  className="adm-input adm-input--lead"
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://example.com/dars.mp4"
                />
              </span>
              <span className="adm-field__hint">To‘g‘ridan-to‘g‘ri MP4 havolasi yoki brauzerda ochiladigan video manzili bo‘lishi kerak.</span>
            </>
          ) : (
            <div className="adm-upload">
              {videoFile ? (
                <div className="adm-upload__file">
                  <span className="adm-upload__file-icon"><PlayCircle size={18} /></span>
                  <div>
                    <strong>{videoFile.original_name || videoFile.file}</strong>
                    <small>{videoFile.size ? `${formatBytes(videoFile.size)} · ` : ''}video fayl tanlandi</small>
                  </div>
                  <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => videoRef.current?.click()} disabled={videoBusy}>
                    {videoBusy ? <span className="spinner spinner--sm" /> : <Upload size={14} />} Almashtirish
                  </button>
                  <button
                    type="button"
                    className="adm-iconbtn adm-iconbtn--danger adm-iconbtn--sm"
                    onClick={() => setVideoFile(null)}
                    aria-label="Videoni olib tashlash"
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <>
                  <button type="button" className="adm-btn adm-btn--ghost" onClick={() => videoRef.current?.click()} disabled={videoBusy}>
                    {videoBusy ? <span className="spinner spinner--sm" /> : <Upload size={16} />}
                    {videoBusy ? 'Video yuklanmoqda...' : 'Video faylni tanlash'}
                  </button>
                  <span className="adm-upload__hint">MP4, WEBM, MOV, OGG yoki M4V · 450 MB gacha</span>
                </>
              )}
              <input
                ref={videoRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,video/ogg,video/x-m4v,video/*"
                onChange={uploadVideo}
                hidden
              />
            </div>
          )}
        </section>

        <section className="adm-form__section">
          <div className="adm-form__section-head">
            <h4>Qo‘shimcha material <span className="adm-optional">ixtiyoriy</span></h4>
            <span>Dars bilan birga yuklab olinadigan fayl</span>
          </div>

          <label className="adm-field">
            <span className="adm-field__label">Material nomi</span>
            <input
              className="adm-input"
              type="text"
              value={materialTitle}
              onChange={(e) => setMaterialTitle(e.target.value)}
              placeholder="Masalan: Dars konspekti (PDF)"
              maxLength={180}
              disabled={!materialFile}
            />
            {!materialFile && (
              <span className="adm-field__hint">Material nomini yozish uchun avval fayl yuklang yoki mavjud materialni saqlab qoldiring.</span>
            )}
          </label>

          <div className="adm-upload">
            {materialFile ? (
              <div className="adm-upload__file">
                <span className="adm-upload__file-icon"><FileText size={18} /></span>
                <div>
                  <strong>{materialFile.original_name || materialFile.file}</strong>
                  <small>{formatBytes(materialFile.size)} · biriktirilgan material</small>
                </div>
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => materialRef.current?.click()} disabled={materialBusy}>
                  {materialBusy ? <span className="spinner spinner--sm" /> : <Upload size={14} />} Almashtirish
                </button>
                <button
                  type="button"
                  className="adm-iconbtn adm-iconbtn--danger adm-iconbtn--sm"
                  onClick={() => { setMaterialFile(null); setMaterialTitle(''); }}
                  aria-label="Materialni olib tashlash"
                  title="Materialni olib tashlash"
                >
                  <X size={15} />
                </button>
              </div>
            ) : (
              <>
                <button type="button" className="adm-btn adm-btn--ghost" onClick={() => materialRef.current?.click()} disabled={materialBusy}>
                  {materialBusy ? <span className="spinner spinner--sm" /> : <Upload size={16} />}
                  {materialBusy ? 'Fayl yuklanmoqda...' : 'Material faylini tanlash'}
                </button>
                <span className="adm-upload__hint">PDF, ZIP, DOCX yoki boshqa fayl · 80 MB gacha</span>
              </>
            )}
            <input ref={materialRef} type="file" onChange={uploadMaterial} hidden />
          </div>
        </section>

        <div className={`adm-editor__foot ${error ? 'adm-editor__foot--alert' : ''}`}>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="adm-editor__foot-actions">
            <button type="button" className="adm-btn adm-btn--ghost" onClick={onClose} disabled={busy}>
              Bekor qilish
            </button>
            <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>
              {saving ? <span className="spinner spinner--sm" /> : <Save size={16} />}
              {saving ? 'Saqlanmoqda...' : isNew ? 'Darslikni qo‘shish' : 'O‘zgarishlarni saqlash'}
            </button>
          </div>
        </div>
      </form>
    </AdminDrawer>
  );
}
