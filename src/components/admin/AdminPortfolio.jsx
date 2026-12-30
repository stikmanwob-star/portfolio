import { useEffect, useRef, useState } from 'react';
import {
  Download, ExternalLink, FolderKanban, FolderLock, ImagePlus, Pencil, Plus, Save,
  Trash2, Upload, X,
} from 'lucide-react';
import AdminDrawer from './AdminDrawer.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import Cover from '../Cover.jsx';
import { api, uploadToLibrary } from '../../lib/api.js';
import { formatBytes, formatNumber } from '../../lib/format.js';
import { useToast } from '../../context/ToastContext.jsx';

function emptyForm() {
  return {
    title: '', category: '', client_type: '', year: String(new Date().getFullYear()),
    description: '', cover: '', tags: '', demo_url: '', featured: false,
  };
}

function formFrom(project) {
  if (!project) return emptyForm();
  return {
    title: project.title || '',
    category: project.category || '',
    client_type: project.client_type || '',
    year: project.year || String(new Date().getFullYear()),
    description: project.description || '',
    cover: project.cover || '',
    tags: (project.tags || []).join(', '),
    demo_url: project.demo_url || '',
    featured: Boolean(project.featured),
  };
}

export default function AdminPortfolio({ token, projects = [], loading = false, onChanged, quickCreate = 0 }) {
  const toast = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editorKey, setEditorKey] = useState(0);
  const [confirm, setConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const lastQuick = useRef(quickCreate);

  function openNew() {
    setEditing(null);
    setEditorKey((k) => k + 1);
    setDrawerOpen(true);
  }

  function openEdit(project) {
    setEditing(project);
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
      const res = await api(`/api/admin/portfolio/${confirm.id}`, { method: 'DELETE', token });
      toast.push(res?.message || 'Loyiha o‘chirildi');
      setConfirm(null);
      onChanged?.();
    } catch (error) {
      toast.push(error.message || 'Loyihani o‘chirib bo‘lmadi', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="adm-page">
      <div className="adm-page__bar">
        <div className="adm-page__bar-text">
          <strong>{projects.length} ta loyiha</strong>
          <span>«Yuklab olinadigan» yoki «faqat ko‘rish» turini har bir loyiha uchun alohida belgilaysiz.</span>
        </div>
        <button type="button" className="adm-btn adm-btn--primary" onClick={openNew}>
          <Plus size={16} /> Yangi loyiha qo‘shish
        </button>
      </div>

      {loading && projects.length === 0 ? (
        <div className="adm-rows">
          {[0, 1, 2].map((i) => <div key={i} className="adm-row adm-row--skeleton skeleton" />)}
        </div>
      ) : projects.length === 0 ? (
        <div className="adm-empty">
          <span className="adm-empty__icon"><FolderKanban size={26} /></span>
          <h3>Portfolio hali bo‘sh</h3>
          <p>Birinchi loyihangizni qo‘shing: rasm, tavsif va yuklab olish turini belgilang.</p>
          <button type="button" className="adm-btn adm-btn--primary" onClick={openNew}>
            <Plus size={16} /> Yangi loyiha qo‘shish
          </button>
        </div>
      ) : (
        <div className="adm-rows">
          {projects.map((project) => {
            const open = Boolean(project.downloadable && project.file);
            return (
              <article key={project.id} className={`adm-row adm-project ${open ? 'is-open' : 'is-locked'}`}>
                <div className="adm-project__cover">
                  <Cover src={project.cover} alt={project.title} letter={project.title?.[0] || 'P'} />
                  <span className={`adm-project__cover-tag ${open ? 'is-open' : 'is-locked'}`}>
                    {open ? <Download size={12} /> : <FolderLock size={12} />}
                    {open ? 'Yuklab olish' : 'Faqat ko‘rish'}
                  </span>
                </div>

                <div className="adm-project__main">
                  <div className="adm-project__title">
                    <h4>{project.title}</h4>
                    {project.featured && <span className="adm-flag adm-flag--lime">Tanlangan</span>}
                  </div>
                  <div className="adm-project__meta">
                    <span>{project.category || 'Kategoriyasiz'}</span>
                    <i />
                    <span>{project.client_type || 'Mijoz ko‘rsatilmagan'}</span>
                    <i />
                    <span>{project.year || '—'}</span>
                  </div>
                  <p className="adm-project__desc">{project.description || 'Tavsif kiritilmagan'}</p>
                  <div className="adm-project__stats">
                    {open ? (
                      <>
                        <span><Download size={13} /> {formatNumber(project.downloads)} marta yuklangan</span>
                        <span>{formatBytes(project.file_size)}</span>
                        <span className="adm-project__file">{project.original_name}</span>
                      </>
                    ) : (
                      <span><FolderLock size={13} /> Manba fayli yopiq — yuklab olish tugmasi saytda ko‘rinmaydi</span>
                    )}
                    {project.demo_url && (
                      <a href={project.demo_url} target="_blank" rel="noreferrer">
                        Demo <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>

                <div className="adm-project__actions">
                  <button type="button" className="adm-btn adm-btn--primary adm-btn--sm" onClick={() => openEdit(project)}>
                    <Pencil size={14} /> Tahrirlash
                  </button>
                  <button
                    type="button"
                    className="adm-iconbtn adm-iconbtn--danger"
                    onClick={() => setConfirm(project)}
                    aria-label={`${project.title} loyihasini o‘chirish`}
                    title="Loyihani o‘chirish"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="adm-tip">
        <FolderLock size={15} />
        <p>
          Turini o‘zgartirish saytdagi ko‘rinishni darhol yangilaydi: <strong>«Faqat ko‘rish»</strong> loyihalarda yuklab olish
          havolasi umuman yashiriladi va server ham faylni bermaydi. <strong>«Yuklab olinadigan»</strong> loyiha uchun fayl yuklash majburiy.
        </p>
      </div>

      <PortfolioEditor
        key={`${editorKey}-${editing?.id ?? 'new'}`}
        open={drawerOpen}
        project={editing}
        token={token}
        onClose={() => setDrawerOpen(false)}
        onSaved={onChanged}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        title="Loyihani o‘chirasizmi?"
        message={confirm ? `«${confirm.title}» loyihasi va unga biriktirilgan fayl butunlay o‘chib ketadi. Bu amalni ortga qaytarib bo‘lmaydi.` : ''}
        confirmLabel="Loyihani o‘chirish"
        busy={deleting}
        onConfirm={handleDelete}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}

function PortfolioEditor({ open, project, token, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => formFrom(project));
  const [downloadable, setDownloadable] = useState(() => Boolean(project?.downloadable));
  const [fileObj, setFileObj] = useState(() => (
    project?.file ? { file: project.file, original_name: project.original_name, size: project.file_size } : null
  ));
  const [coverBusy, setCoverBusy] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const coverRef = useRef(null);
  const fileRef = useRef(null);

  const isNew = !project?.id;

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleCover(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      setError('Muqova uchun faqat rasm fayli yuklang (JPG, PNG, WEBP).');
      return;
    }
    setCoverBusy(true);
    setError('');
    try {
      const res = await uploadToLibrary('image', file, token);
      setField('cover', res.url);
      toast.push('Loyiha rasmi yuklandi');
    } catch (err) {
      setError(err.message || 'Rasmni yuklab bo‘lmadi');
    } finally {
      setCoverBusy(false);
    }
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 80 * 1024 * 1024) {
      setError('Fayl hajmi 80 MB dan oshmasligi kerak.');
      return;
    }
    setFileBusy(true);
    setError('');
    try {
      const res = await uploadToLibrary('file', file, token);
      setFileObj(res);
      toast.push('Loyiha fayli yuklandi');
    } catch (err) {
      setError(err.message || 'Faylni yuklab bo‘lmadi');
    } finally {
      setFileBusy(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving || coverBusy || fileBusy) return;
    setError('');
    const title = form.title.trim();
    if (title.length < 2) {
      setError('Loyiha nomini kiriting (kamida 2 ta belgi).');
      return;
    }
    if (form.demo_url.trim() && !/^https?:\/\/\S+$/i.test(form.demo_url.trim())) {
      setError('Demo havola http:// yoki https:// bilan boshlanishi kerak.');
      return;
    }
    if (downloadable && !fileObj?.file) {
      setError('Yuklab olinadigan loyiha uchun fayl yuklash shart. Fayl tanlang yoki «Faqat ko‘rish» turini belgilang.');
      return;
    }
    const payload = {
      title,
      category: form.category.trim(),
      client_type: form.client_type.trim(),
      year: form.year.trim(),
      description: form.description.trim(),
      cover: form.cover.trim(),
      tags: form.tags.split(/[,\n]+/).map((t) => t.trim()).filter(Boolean),
      demo_url: form.demo_url.trim(),
      downloadable,
      file: downloadable ? (fileObj?.file || '') : '',
      original_name: downloadable ? (fileObj?.original_name || '') : '',
      featured: Boolean(form.featured),
    };
    setSaving(true);
    try {
      const res = isNew
        ? await api('/api/admin/portfolio', { method: 'POST', token, body: payload })
        : await api(`/api/admin/portfolio/${project.id}`, { method: 'PUT', token, body: payload });
      toast.push(res.message || 'Loyiha saqlandi');
      onSaved?.();
      onClose?.();
    } catch (err) {
      setError(err.message || 'Loyihani saqlab bo‘lmadi');
    } finally {
      setSaving(false);
    }
  }

  const busy = saving || coverBusy || fileBusy;

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      closeDisabled={busy}
      subtitle={isNew ? 'Yangi loyiha' : `Loyiha #${project.id}`}
      title={isNew ? 'Portfolio loyihasi qo‘shish' : 'Loyihani tahrirlash'}
      width="720px"
    >
      <form className="adm-form" onSubmit={handleSubmit} noValidate>
        <section className="adm-form__section">
          <div className="adm-form__section-head">
            <h4>Loyiha haqida</h4>
            <span>Saytdagi portfolio kartasi va oynasida ko‘rinadi</span>
          </div>

          <label className="adm-field">
            <span className="adm-field__label">Loyiha nomi <em>*</em></span>
            <input
              className="adm-input"
              type="text"
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              placeholder="Masalan: Nova Market"
              maxLength={140}
            />
          </label>

          <div className="adm-grid adm-grid--3">
            <label className="adm-field">
              <span className="adm-field__label">Kategoriya</span>
              <input
                className="adm-input"
                type="text"
                value={form.category}
                onChange={(e) => setField('category', e.target.value)}
                placeholder="E-commerce"
                maxLength={100}
              />
            </label>
            <label className="adm-field">
              <span className="adm-field__label">Mijoz turi</span>
              <input
                className="adm-input"
                type="text"
                value={form.client_type}
                onChange={(e) => setField('client_type', e.target.value)}
                placeholder="Mahalliy brend"
                maxLength={100}
              />
            </label>
            <label className="adm-field">
              <span className="adm-field__label">Yil</span>
              <input
                className="adm-input"
                type="text"
                value={form.year}
                onChange={(e) => setField('year', e.target.value)}
                placeholder="2026"
                maxLength={12}
              />
            </label>
          </div>

          <label className="adm-field">
            <span className="adm-field__label">Tavsif</span>
            <textarea
              className="adm-textarea"
              rows={5}
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              placeholder="Muammo, yechim va natijani qisqa va aniq yozing."
              maxLength={4000}
            />
          </label>

          <div className="adm-grid adm-grid--2">
            <label className="adm-field">
              <span className="adm-field__label">Teglar (vergul bilan)</span>
              <input
                className="adm-input"
                type="text"
                value={form.tags}
                onChange={(e) => setField('tags', e.target.value)}
                placeholder="React, Node.js, E-commerce"
              />
            </label>
            <label className="adm-field">
              <span className="adm-field__label">Demo havola (ixtiyoriy)</span>
              <input
                className="adm-input"
                type="url"
                value={form.demo_url}
                onChange={(e) => setField('demo_url', e.target.value)}
                placeholder="https://demo.example.com"
              />
            </label>
          </div>
        </section>

        <section className="adm-form__section">
          <div className="adm-form__section-head">
            <h4>Loyiha rasmi</h4>
            <span>Yuklang yoki havola kiriting</span>
          </div>

          <div className="adm-coverbox">
            <div className="adm-coverbox__preview">
              <Cover src={form.cover} alt="Loyiha rasmi" letter={(form.title || 'P')[0].toUpperCase()} loading="eager" />
              {coverBusy && <span className="adm-coverbox__busy"><span className="spinner" /> Yuklanmoqda...</span>}
            </div>
            <div className="adm-coverbox__controls">
              <span className="adm-field__label">Rasm manzili</span>
              <input
                className="adm-input"
                type="text"
                value={form.cover}
                onChange={(e) => setField('cover', e.target.value)}
                placeholder="https://... yoki /assets/img/loyiha.jpg"
              />
              <div className="adm-coverbox__buttons">
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => coverRef.current?.click()} disabled={coverBusy}>
                  {coverBusy ? <span className="spinner spinner--sm" /> : <ImagePlus size={15} />}
                  Rasm yuklash
                </button>
                {form.cover && (
                  <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setField('cover', '')}>
                    <X size={15} /> Tozalash
                  </button>
                )}
              </div>
              <input ref={coverRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={handleCover} hidden />
            </div>
          </div>
        </section>

        <section className="adm-form__section">
          <div className="adm-form__section-head">
            <h4>Loyiha turi va fayli</h4>
            <span>Yuklab olish mumkinmi yoki faqat ko‘rish uchunmi?</span>
          </div>

          <div className="adm-typepick" role="radiogroup" aria-label="Loyiha turi">
            <button
              type="button"
              role="radio"
              aria-checked={downloadable}
              className={`adm-typepick__card ${downloadable ? 'is-active' : ''}`}
              onClick={() => setDownloadable(true)}
            >
              <span className="adm-typepick__icon"><Download size={19} /></span>
              <span className="adm-typepick__text">
                <strong>Yuklab olinadigan</strong>
                <small>Saytda «Yuklab olish» tugmasi chiqadi. Fayl yuklash shart.</small>
              </span>
              <span className="adm-typepick__radio" />
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={!downloadable}
              className={`adm-typepick__card ${!downloadable ? 'is-active' : ''}`}
              onClick={() => setDownloadable(false)}
            >
              <span className="adm-typepick__icon"><FolderLock size={19} /></span>
              <span className="adm-typepick__text">
                <strong>Faqat ko‘rish</strong>
                <small>Manba yopiq qoladi. Saytda yuklab olish tugmasi ko‘rinmaydi.</small>
              </span>
              <span className="adm-typepick__radio" />
            </button>
          </div>

          {downloadable ? (
            <div className="adm-upload">
              {fileObj ? (
                <div className="adm-upload__file">
                  <span className="adm-upload__file-icon"><Download size={18} /></span>
                  <div>
                    <strong>{fileObj.original_name || fileObj.file}</strong>
                    <small>{formatBytes(fileObj.size)} · yuklab olish uchun tayyor</small>
                  </div>
                  <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => fileRef.current?.click()} disabled={fileBusy}>
                    {fileBusy ? <span className="spinner spinner--sm" /> : <Upload size={14} />} Almashtirish
                  </button>
                  <button
                    type="button"
                    className="adm-iconbtn adm-iconbtn--danger adm-iconbtn--sm"
                    onClick={() => setFileObj(null)}
                    aria-label="Faylni olib tashlash"
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <>
                  <button type="button" className="adm-btn adm-btn--ghost" onClick={() => fileRef.current?.click()} disabled={fileBusy}>
                    {fileBusy ? <span className="spinner spinner--sm" /> : <Upload size={16} />}
                    {fileBusy ? 'Fayl yuklanmoqda...' : 'Loyiha faylini tanlash'}
                  </button>
                  <span className="adm-upload__hint">ZIP, PDF, Figma eksporti yoki boshqa fayl · 80 MB gacha</span>
                </>
              )}
              <input ref={fileRef} type="file" onChange={handleFile} hidden />
            </div>
          ) : (
            <div className="adm-lockednote">
              <FolderLock size={17} />
              <p>
                Loyiha <strong>faqat ko‘rish</strong> rejimida. Server yuklab olish so‘rovini <code>403</code> bilan rad etadi,
                eski fayl esa bazadan olib tashlanadi. Qayta «Yuklab olinadigan» qilsangiz, faylni yangidan yuklashingiz kerak bo‘ladi.
              </p>
            </div>
          )}
        </section>

        <section className="adm-form__section">
          <div className="adm-form__section-head">
            <h4>Ko‘rinish</h4>
          </div>
          <div className="adm-switch-list">
            <label className="adm-switch">
              <input type="checkbox" checked={form.featured} onChange={(e) => setField('featured', e.target.checked)} />
              <span className="adm-switch__track"><i /></span>
              <span className="adm-switch__text">
                <strong>Tanlangan loyiha</strong>
                <small>Portfolio bo‘limida birinchi bo‘lib, keng formatda ko‘rsatiladi.</small>
              </span>
            </label>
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
              {saving ? 'Saqlanmoqda...' : isNew ? 'Loyihani qo‘shish' : 'O‘zgarishlarni saqlash'}
            </button>
          </div>
        </div>
      </form>
    </AdminDrawer>
  );
}
