import { useRef, useState } from 'react';
import {
  Check, Download, FileText, Film, Globe, ImagePlus, Link2, PlayCircle, Plus, Save,
  Trash2, Upload, X,
} from 'lucide-react';
import AdminDrawer from './AdminDrawer.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import Cover from '../Cover.jsx';
import { api, uploadToLibrary } from '../../lib/api.js';
import { formatBytes, formatSom } from '../../lib/format.js';
import { useToast } from '../../context/ToastContext.jsx';

function toForm(course) {
  return {
    title: course?.title || '',
    subtitle: course?.subtitle || '',
    price: course?.price ?? '',
    old_price: course?.old_price ?? '',
    level: course?.level || '',
    category: course?.category || '',
    cover: course?.cover || '',
    description: course?.description || '',
    outcomes: (course?.outcomes || []).join('\n'),
    tags: (course?.tags || []).join(', '),
    featured: Boolean(course?.featured),
    published: course ? Boolean(course.published) : true,
  };
}

function splitList(value) {
  return String(value || '')
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);
}

function splitTags(value) {
  return String(value || '')
    .split(/[,\n]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

const LEVEL_SUGGESTIONS = ['Boshlang‘ich', 'O‘rta daraja', 'Ilg‘or daraja', 'Barcha darajalar'];

export default function CourseEditor({ open, course, token, onClose, onChanged }) {
  const toast = useToast();
  const [current, setCurrent] = useState(course || null);
  const [tab, setTab] = useState('info');
  const [form, setForm] = useState(() => toForm(course));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [coverBusy, setCoverBusy] = useState(false);
  const coverInputRef = useRef(null);

  const isNew = !current?.id;
  const videos = current?.videos || [];
  const materials = current?.materials || [];

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function refreshCourse() {
    try {
      const data = await api('/api/admin/courses', { token });
      const fresh = (data.courses || []).find((item) => item.id === current?.id);
      if (fresh) setCurrent(fresh);
      onChanged?.();
    } catch (err) {
      toast.push(err.message || 'Kurs ma’lumotlarini yangilab bo‘lmadi', 'error');
    }
  }

  function handleCourseUpdate(updated) {
    if (updated) setCurrent(updated);
  }

  async function handleSave(e) {
    e?.preventDefault?.();
    if (saving) return;
    setError('');
    const title = form.title.trim();
    if (title.length < 2) {
      setError('Kurs nomini kamida 2 ta belgi bilan kiriting.');
      return;
    }
    const price = Number(form.price);
    if (String(form.price).trim() === '' || !Number.isFinite(price) || price < 0) {
      setError('Narxni to‘g‘ri kiriting — bo‘sh yoki manfiy bo‘lmasin.');
      return;
    }
    let oldPrice = null;
    if (String(form.old_price).trim() !== '') {
      oldPrice = Number(form.old_price);
      if (!Number.isFinite(oldPrice) || oldPrice < 0) {
        setError('Eski narxni to‘g‘ri kiriting yoki maydonni bo‘sh qoldiring.');
        return;
      }
    }
    const payload = {
      title,
      subtitle: form.subtitle.trim(),
      description: form.description.trim(),
      price: Math.round(price),
      old_price: oldPrice === null ? null : Math.round(oldPrice),
      level: form.level.trim(),
      category: form.category.trim(),
      cover: form.cover.trim(),
      outcomes: splitList(form.outcomes),
      tags: splitTags(form.tags),
      featured: Boolean(form.featured),
      published: Boolean(form.published),
    };

    setSaving(true);
    try {
      const res = isNew
        ? await api('/api/admin/courses', { method: 'POST', token, body: payload })
        : await api(`/api/admin/courses/${current.id}`, { method: 'PUT', token, body: payload });
      setCurrent(res.course);
      toast.push(res.message || (isNew ? 'Yangi kurs yaratildi. Endi video va material qo‘shishingiz mumkin.' : 'Kurs ma’lumotlari saqlandi'));
      onChanged?.();
    } catch (err) {
      setError(err.message || 'Kursni saqlab bo‘lmadi. Qayta urinib ko‘ring.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCoverFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      setError('Muqova uchun faqat rasm fayli yuklang (JPG, PNG, WEBP, GIF).');
      return;
    }
    setCoverBusy(true);
    setError('');
    try {
      const res = await uploadToLibrary('image', file, token);
      setField('cover', res.url);
      toast.push('Muqova rasmi yuklandi');
    } catch (err) {
      setError(err.message || 'Rasmni yuklab bo‘lmadi');
    } finally {
      setCoverBusy(false);
    }
  }

  const priceNumber = Number(form.price) || 0;
  const oldPriceNumber = Number(form.old_price) || 0;
  const discount = oldPriceNumber > priceNumber && priceNumber > 0
    ? Math.round((1 - priceNumber / oldPriceNumber) * 100)
    : 0;

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      closeDisabled={saving || coverBusy}
      subtitle={isNew ? 'Yangi kurs' : `Kurs #${current.id}`}
      title={isNew ? 'Yangi kurs qo‘shish' : (current?.title || 'Kursni tahrirlash')}
      width="780px"
    >
      <div className="adm-etabs" role="tablist" aria-label="Kurs bo‘limlari">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'info'}
          className={`adm-etab ${tab === 'info' ? 'is-active' : ''}`}
          onClick={() => setTab('info')}
        >
          <FileText size={16} /> Ma’lumotlar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'videos'}
          className={`adm-etab ${tab === 'videos' ? 'is-active' : ''}`}
          onClick={() => setTab('videos')}
          disabled={isNew}
          title={isNew ? 'Avval kurs ma’lumotlarini saqlang' : undefined}
        >
          <Film size={16} /> Videolar
          <span className="adm-etab__count">{isNew ? '—' : videos.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'materials'}
          className={`adm-etab ${tab === 'materials' ? 'is-active' : ''}`}
          onClick={() => setTab('materials')}
          disabled={isNew}
          title={isNew ? 'Avval kurs ma’lumotlarini saqlang' : undefined}
        >
          <FileText size={16} /> Materiallar
          <span className="adm-etab__count">{isNew ? '—' : materials.length}</span>
        </button>
        {isNew && <span className="adm-etabs__hint">Video va materiallar kurs saqlangach ochiladi</span>}
      </div>

      {tab === 'info' && (
        <form className="adm-form" onSubmit={handleSave} noValidate>
          {!isNew && (
            <div className="adm-saved-note">
              <Check size={15} /> Kurs tizimda saqlangan. Video va materiallarni yuqoridagi bo‘limlardan boshqaring.
            </div>
          )}

          <section className="adm-form__section">
            <div className="adm-form__section-head">
              <h4>Asosiy ma’lumotlar</h4>
              <span>Saytdagi kurs kartasida ko‘rinadigan matnlar</span>
            </div>

            <label className="adm-field">
              <span className="adm-field__label">Kurs nomi <em>*</em></span>
              <input
                className="adm-input"
                type="text"
                value={form.title}
                onChange={(e) => setField('title', e.target.value)}
                placeholder="Masalan: Python va AI Muhandisligi"
                maxLength={140}
              />
            </label>

            <label className="adm-field">
              <span className="adm-field__label">Qisqa tavsif</span>
              <input
                className="adm-input"
                type="text"
                value={form.subtitle}
                onChange={(e) => setField('subtitle', e.target.value)}
                placeholder="Bir jumlada kursning asosiy va’dasi"
                maxLength={240}
              />
            </label>

            <div className="adm-grid adm-grid--2">
              <label className="adm-field">
                <span className="adm-field__label">Kategoriya</span>
                <input
                  className="adm-input"
                  type="text"
                  value={form.category}
                  onChange={(e) => setField('category', e.target.value)}
                  placeholder="Frontend, AI, UI/UX..."
                  maxLength={80}
                />
              </label>
              <label className="adm-field">
                <span className="adm-field__label">Daraja</span>
                <input
                  className="adm-input"
                  type="text"
                  value={form.level}
                  onChange={(e) => setField('level', e.target.value)}
                  placeholder="Boshlang‘ich"
                  maxLength={80}
                  list="adm-level-suggestions"
                />
                <datalist id="adm-level-suggestions">
                  {LEVEL_SUGGESTIONS.map((item) => <option key={item} value={item} />)}
                </datalist>
              </label>
            </div>

            <label className="adm-field">
              <span className="adm-field__label">To‘liq tavsif</span>
              <textarea
                className="adm-textarea"
                rows={5}
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                placeholder="Kurs kimlar uchun, nimani o‘rgatadi va qanday natija beradi?"
                maxLength={5000}
              />
              <span className="adm-field__hint">{form.description.length} / 5000 belgi</span>
            </label>
          </section>

          <section className="adm-form__section">
            <div className="adm-form__section-head">
              <h4>Narx va muqova</h4>
              <span>Narxlar so‘mda kiritiladi</span>
            </div>

            <div className="adm-grid adm-grid--2">
              <label className="adm-field">
                <span className="adm-field__label">Joriy narx <em>*</em></span>
                <span className="adm-input-affix">
                  <input
                    className="adm-input"
                    type="number"
                    min="0"
                    step="1000"
                    inputMode="numeric"
                    value={form.price}
                    onChange={(e) => setField('price', e.target.value)}
                    placeholder="1490000"
                  />
                  <i>so‘m</i>
                </span>
              </label>
              <label className="adm-field">
                <span className="adm-field__label">Eski (chegirmadagi) narx</span>
                <span className="adm-input-affix">
                  <input
                    className="adm-input"
                    type="number"
                    min="0"
                    step="1000"
                    inputMode="numeric"
                    value={form.old_price}
                    onChange={(e) => setField('old_price', e.target.value)}
                    placeholder="Ixtiyoriy"
                  />
                  <i>so‘m</i>
                </span>
                {discount > 0 && (
                  <span className="adm-field__ok">Saytda −{discount}% chegirma ko‘rinadi · tejam {formatSom(oldPriceNumber - priceNumber)}</span>
                )}
              </label>
            </div>

            <div className="adm-coverbox">
              <div className="adm-coverbox__preview">
                <Cover src={form.cover} alt="Kurs muqovasi" letter={(form.title || 'K')[0].toUpperCase()} loading="eager" />
                {coverBusy && <span className="adm-coverbox__busy"><span className="spinner" /> Yuklanmoqda...</span>}
              </div>
              <div className="adm-coverbox__controls">
                <span className="adm-field__label">Muqova rasmi</span>
                <input
                  className="adm-input"
                  type="text"
                  value={form.cover}
                  onChange={(e) => setField('cover', e.target.value)}
                  placeholder="https://... yoki /assets/img/kurs.jpg"
                />
                <div className="adm-coverbox__buttons">
                  <button
                    type="button"
                    className="adm-btn adm-btn--ghost adm-btn--sm"
                    onClick={() => coverInputRef.current?.click()}
                    disabled={coverBusy}
                  >
                    {coverBusy ? <span className="spinner spinner--sm" /> : <ImagePlus size={15} />}
                    Rasm yuklash
                  </button>
                  {form.cover && (
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setField('cover', '')}>
                      <X size={15} /> Tozalash
                    </button>
                  )}
                </div>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  onChange={handleCoverFile}
                  hidden
                />
                <p className="adm-field__hint">JPG, PNG, WEBP yoki GIF · 12 MB gacha. Yuklamasangiz ham havola kiritishingiz mumkin.</p>
              </div>
            </div>
          </section>

          <section className="adm-form__section">
            <div className="adm-form__section-head">
              <h4>Dastur va natijalar</h4>
              <span>Har bir band yangi qatorda yoziladi</span>
            </div>

            <label className="adm-field">
              <span className="adm-field__label">Kurs yakunida o‘quvchi nimalarni bilib oladi?</span>
              <textarea
                className="adm-textarea"
                rows={5}
                value={form.outcomes}
                onChange={(e) => setField('outcomes', e.target.value)}
                placeholder={'React arxitekturasini chuqur o‘rganasiz\nReal loyihani noldan oxirigacha yaratasiz\n...'}
              />
              <span className="adm-field__hint">Saytda kurs kartasida birinchi 4 ta band ko‘rinadi</span>
            </label>

            <label className="adm-field">
              <span className="adm-field__label">Teglar (vergul bilan)</span>
              <input
                className="adm-input"
                type="text"
                value={form.tags}
                onChange={(e) => setField('tags', e.target.value)}
                placeholder="React, JavaScript, Amaliy loyiha"
              />
            </label>
          </section>

          <section className="adm-form__section">
            <div className="adm-form__section-head">
              <h4>Ko‘rinish sozlamalari</h4>
            </div>

            <div className="adm-switch-list">
              <label className="adm-switch">
                <input type="checkbox" checked={form.featured} onChange={(e) => setField('featured', e.target.checked)} />
                <span className="adm-switch__track"><i /></span>
                <span className="adm-switch__text">
                  <strong>Tanlangan kurs</strong>
                  <small>Bosh sahifada yashil katta karta bo‘lib ajralib turadi va «Venom» tugmasi bilan sotiladi.</small>
                </span>
              </label>
              <label className="adm-switch">
                <input type="checkbox" checked={form.published} onChange={(e) => setField('published', e.target.checked)} />
                <span className="adm-switch__track"><i /></span>
                <span className="adm-switch__text">
                  <strong>Saytda ochiq</strong>
                  <small>O‘chirib qo‘ysangiz, kurs ommaviy sahifada ko‘rinmaydi va sotib olinmaydi.</small>
                </span>
              </label>
            </div>
          </section>

          <div className={`adm-editor__foot ${error ? 'adm-editor__foot--alert' : ''}`}>
            {error && <div className="form-error" role="alert">{error}</div>}
            <div className="adm-editor__foot-actions">
              <button type="button" className="adm-btn adm-btn--ghost" onClick={onClose} disabled={saving}>
                Bekor qilish
              </button>
              <button type="submit" className="adm-btn adm-btn--primary" disabled={saving || coverBusy}>
                {saving ? <span className="spinner spinner--sm" /> : <Save size={16} />}
                {saving ? 'Saqlanmoqda...' : isNew ? 'Kursni yaratish' : 'O‘zgarishlarni saqlash'}
              </button>
            </div>
          </div>
        </form>
      )}

      {tab === 'videos' && !isNew && (
        <VideosPanel
          current={current}
          token={token}
          onCourseUpdate={handleCourseUpdate}
          refreshCourse={refreshCourse}
          onChanged={onChanged}
        />
      )}

      {tab === 'materials' && !isNew && (
        <MaterialsPanel
          current={current}
          token={token}
          onCourseUpdate={handleCourseUpdate}
          refreshCourse={refreshCourse}
          onChanged={onChanged}
          closeFooter={onClose}
        />
      )}
    </AdminDrawer>
  );
}

/* -------------------------------------------------------------------------- */
/*  Videos                                                                    */
/* -------------------------------------------------------------------------- */

function VideosPanel({ current, token, onCourseUpdate, refreshCourse, onChanged }) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('');
  const [isPreview, setIsPreview] = useState(false);
  const [sourceType, setSourceType] = useState('url');
  const [url, setUrl] = useState('');
  const [uploaded, setUploaded] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const fileRef = useRef(null);

  const videos = current.videos || [];

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 450 * 1024 * 1024) {
      setError('Video hajmi 450 MB dan oshmasligi kerak.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const res = await uploadToLibrary('video', file, token);
      setUploaded(res);
      if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ''));
    } catch (err) {
      setError(err.message || 'Videoni yuklab bo‘lmadi');
    } finally {
      setUploading(false);
    }
  }

  async function handleAdd(e) {
    e.preventDefault();
    if (busy || uploading) return;
    setError('');
    if (title.trim().length < 2) {
      setError('Video sarlavhasini kiriting (kamida 2 ta belgi).');
      return;
    }
    const body = { title: title.trim(), duration: duration.trim(), is_preview: isPreview };
    if (sourceType === 'url') {
      if (!/^https?:\/\/\S+$/i.test(url.trim())) {
        setError('Video havolasi http:// yoki https:// bilan boshlanishi kerak.');
        return;
      }
      body.url = url.trim();
    } else {
      if (!uploaded) {
        setError('Avval video faylni yuklang.');
        return;
      }
      body.file = uploaded.file;
      body.original_name = uploaded.original_name;
    }

    setBusy(true);
    try {
      const res = await api(`/api/admin/courses/${current.id}/videos`, { method: 'POST', token, body });
      onCourseUpdate(res.course);
      toast.push(res.message || 'Yangi video dars qo‘shildi');
      setTitle('');
      setDuration('');
      setIsPreview(false);
      setUrl('');
      setUploaded(null);
      onChanged?.();
    } catch (err) {
      setError(err.message || 'Videoni qo‘shib bo‘lmadi');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!confirm || deleting) return;
    setDeleting(true);
    try {
      const res = await api(`/api/admin/videos/${confirm.id}`, { method: 'DELETE', token });
      toast.push(res?.message || 'Video o‘chirildi');
      setConfirm(null);
      await refreshCourse();
    } catch (err) {
      toast.push(err.message || 'Videoni o‘chirib bo‘lmadi', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="adm-subpanel">
      <form className="adm-addcard" onSubmit={handleAdd} noValidate>
        <div className="adm-addcard__head">
          <span className="adm-addcard__icon"><Plus size={17} /></span>
          <div>
            <h4>Yangi video dars qo‘shish</h4>
            <p>Video havolasini (YouTube, Google Drive, to‘g‘ridan-to‘g‘ri MP4) kiriting yoki faylni yuklang.</p>
          </div>
        </div>

        {error && <div className="form-error" role="alert">{error}</div>}

        <div className="adm-grid adm-grid--2">
          <label className="adm-field">
            <span className="adm-field__label">Dars sarlavhasi <em>*</em></span>
            <input
              className="adm-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="1-dars: Muhitni sozlash"
              maxLength={180}
            />
          </label>
          <label className="adm-field">
            <span className="adm-field__label">Davomiyligi</span>
            <input
              className="adm-input"
              type="text"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="12:40"
              maxLength={20}
            />
          </label>
        </div>

        <div className="adm-field">
          <span className="adm-field__label">Video manbasi <em>*</em></span>
          <div className="adm-seg" role="group" aria-label="Video manbasi turi">
            <button type="button" className={sourceType === 'url' ? 'is-active' : ''} onClick={() => setSourceType('url')}>
              <Globe size={15} /> Havola (URL)
            </button>
            <button type="button" className={sourceType === 'file' ? 'is-active' : ''} onClick={() => setSourceType('file')}>
              <Upload size={15} /> Fayl yuklash
            </button>
          </div>

          {sourceType === 'url' ? (
            <span className="adm-input-affix">
              <Link2 size={16} className="adm-input-affix__lead" />
              <input
                className="adm-input adm-input--lead"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/video.mp4"
              />
            </span>
          ) : (
            <div className="adm-upload">
              {uploaded ? (
                <div className="adm-upload__file">
                  <span className="adm-upload__file-icon"><Film size={18} /></span>
                  <div>
                    <strong>{uploaded.original_name}</strong>
                    <small>{formatBytes(uploaded.size)} · yuklandi</small>
                  </div>
                  <button
                    type="button"
                    className="adm-iconbtn adm-iconbtn--danger adm-iconbtn--sm"
                    onClick={() => setUploaded(null)}
                    aria-label="Yuklangan videoni olib tashlash"
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    className="adm-btn adm-btn--ghost"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                  >
                    {uploading ? <span className="spinner spinner--sm" /> : <Upload size={16} />}
                    {uploading ? 'Video yuklanmoqda...' : 'Video faylni tanlash'}
                  </button>
                  <span className="adm-upload__hint">MP4, WEBM, MOV, OGG yoki M4V · 450 MB gacha</span>
                </>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,video/ogg,video/x-m4v,video/*"
                onChange={handleFile}
                hidden
              />
            </div>
          )}
        </div>

        <div className="adm-addcard__foot">
          <label className="adm-check">
            <input type="checkbox" checked={isPreview} onChange={(e) => setIsPreview(e.target.checked)} />
            <span><Check size={12} strokeWidth={3} /></span>
            <em>Bepul sinov darsi — sotib olmagan foydalanuvchilar ham ko‘ra oladi</em>
          </label>
          <button type="submit" className="adm-btn adm-btn--primary" disabled={busy || uploading}>
            {busy ? <span className="spinner spinner--sm" /> : <Plus size={16} />}
            {busy ? 'Qo‘shilmoqda...' : 'Videoni qo‘shish'}
          </button>
        </div>
      </form>

      <div className="adm-medialist">
        <div className="adm-medialist__head">
          <h4>Kursdagi video darslar</h4>
          <span>{videos.length} ta</span>
        </div>

        {videos.length === 0 ? (
          <div className="adm-emptylist">
            <Film size={22} />
            <p>Hali video dars qo‘shilmagan. Yuqoridagi shakl orqali birinchi darsni qo‘shing.</p>
          </div>
        ) : (
          videos.map((video, index) => (
            <article key={video.id} className="adm-media">
              <span className="adm-media__num">{String(index + 1).padStart(2, '0')}</span>
              <span className="adm-media__icon"><Film size={17} /></span>
              <div className="adm-media__main">
                <strong>{video.title}</strong>
                <div className="adm-media__meta">
                  <span>{video.duration || 'Davomiylik kiritilmagan'}</span>
                  <i />
                  <span>{video.file ? `Fayl: ${video.original_name || video.file}` : 'Tashqi havola'}</span>
                </div>
              </div>
              {video.is_preview
                ? <span className="adm-flag adm-flag--lime">Bepul</span>
                : <span className="adm-flag adm-flag--muted">Yopiq</span>}
              <div className="adm-media__actions">
                {video.play_url && (
                  <a
                    className="adm-iconbtn adm-iconbtn--sm"
                    href={video.play_url}
                    target="_blank"
                    rel="noreferrer"
                    title="Videoni yangi oynada ko‘rish"
                    aria-label={`${video.title} videosini ko‘rish`}
                  >
                    <PlayCircle size={16} />
                  </a>
                )}
                <button
                  type="button"
                  className="adm-iconbtn adm-iconbtn--danger adm-iconbtn--sm"
                  onClick={() => setConfirm(video)}
                  title="Videoni o‘chirish"
                  aria-label={`${video.title} videosini o‘chirish`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirm)}
        title="Video darsni o‘chirasizmi?"
        message={confirm ? `«${confirm.title}» darsi kursdan va foydalanuvchilar kutubxonasidan olib tashlanadi. Bu amalni ortga qaytarib bo‘lmaydi.` : ''}
        confirmLabel="Videoni o‘chirish"
        busy={deleting}
        onConfirm={handleDelete}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Materials                                                                 */
/* -------------------------------------------------------------------------- */

function MaterialsPanel({ current, token, onCourseUpdate, refreshCourse, onChanged, closeFooter }) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [sourceType, setSourceType] = useState('file');
  const [url, setUrl] = useState('');
  const [uploaded, setUploaded] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const fileRef = useRef(null);

  const materials = current.materials || [];

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 80 * 1024 * 1024) {
      setError('Material hajmi 80 MB dan oshmasligi kerak.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const res = await uploadToLibrary('file', file, token);
      setUploaded(res);
      if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, ''));
    } catch (err) {
      setError(err.message || 'Materialni yuklab bo‘lmadi');
    } finally {
      setUploading(false);
    }
  }

  async function handleAdd(e) {
    e.preventDefault();
    if (busy || uploading) return;
    setError('');
    if (title.trim().length < 2) {
      setError('Material nomini kiriting (kamida 2 ta belgi).');
      return;
    }
    const body = { title: title.trim() };
    if (sourceType === 'url') {
      if (!/^https?:\/\/\S+$/i.test(url.trim())) {
        setError('Material havolasi http:// yoki https:// bilan boshlanishi kerak.');
        return;
      }
      body.url = url.trim();
    } else {
      if (!uploaded) {
        setError('Avval material faylini yuklang.');
        return;
      }
      body.file = uploaded.file;
      body.original_name = uploaded.original_name;
    }

    setBusy(true);
    try {
      const res = await api(`/api/admin/courses/${current.id}/materials`, { method: 'POST', token, body });
      onCourseUpdate(res.course);
      toast.push(res.message || 'Yangi material qo‘shildi');
      setTitle('');
      setUrl('');
      setUploaded(null);
      onChanged?.();
    } catch (err) {
      setError(err.message || 'Materialni qo‘shib bo‘lmadi');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!confirm || deleting) return;
    setDeleting(true);
    try {
      const res = await api(`/api/admin/materials/${confirm.id}`, { method: 'DELETE', token });
      toast.push(res?.message || 'Material o‘chirildi');
      setConfirm(null);
      await refreshCourse();
    } catch (err) {
      toast.push(err.message || 'Materialni o‘chirib bo‘lmadi', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="adm-subpanel">
      <form className="adm-addcard" onSubmit={handleAdd} noValidate>
        <div className="adm-addcard__head">
          <span className="adm-addcard__icon"><Plus size={17} /></span>
          <div>
            <h4>Yangi material qo‘shish</h4>
            <p>PDF, ZIP, taqdimot yoki boshqa faylni yuklang yoki tashqi havola bering. Materiallar faqat kursni sotib olganlarga ochiladi.</p>
          </div>
        </div>

        {error && <div className="form-error" role="alert">{error}</div>}

        <label className="adm-field">
          <span className="adm-field__label">Material nomi <em>*</em></span>
          <input
            className="adm-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Masalan: 1-dars uchun kod namunasi"
            maxLength={180}
          />
        </label>

        <div className="adm-field">
          <span className="adm-field__label">Material manbasi <em>*</em></span>
          <div className="adm-seg" role="group" aria-label="Material manbasi turi">
            <button type="button" className={sourceType === 'file' ? 'is-active' : ''} onClick={() => setSourceType('file')}>
              <Upload size={15} /> Fayl yuklash
            </button>
            <button type="button" className={sourceType === 'url' ? 'is-active' : ''} onClick={() => setSourceType('url')}>
              <Globe size={15} /> Havola (URL)
            </button>
          </div>

          {sourceType === 'url' ? (
            <span className="adm-input-affix">
              <Link2 size={16} className="adm-input-affix__lead" />
              <input
                className="adm-input adm-input--lead"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
              />
            </span>
          ) : (
            <div className="adm-upload">
              {uploaded ? (
                <div className="adm-upload__file">
                  <span className="adm-upload__file-icon"><FileText size={18} /></span>
                  <div>
                    <strong>{uploaded.original_name}</strong>
                    <small>{formatBytes(uploaded.size)} · yuklandi</small>
                  </div>
                  <button
                    type="button"
                    className="adm-iconbtn adm-iconbtn--danger adm-iconbtn--sm"
                    onClick={() => setUploaded(null)}
                    aria-label="Yuklangan materialni olib tashlash"
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    className="adm-btn adm-btn--ghost"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                  >
                    {uploading ? <span className="spinner spinner--sm" /> : <Upload size={16} />}
                    {uploading ? 'Fayl yuklanmoqda...' : 'Material faylini tanlash'}
                  </button>
                  <span className="adm-upload__hint">PDF, ZIP, DOCX, PPTX yoki boshqa fayl · 80 MB gacha</span>
                </>
              )}
              <input ref={fileRef} type="file" onChange={handleFile} hidden />
            </div>
          )}
        </div>

        <div className="adm-addcard__foot">
          <span className="adm-addcard__note">Material yuklab olish havolasi kurs ochilgach paydo bo‘ladi.</span>
          <button type="submit" className="adm-btn adm-btn--primary" disabled={busy || uploading}>
            {busy ? <span className="spinner spinner--sm" /> : <Plus size={16} />}
            {busy ? 'Qo‘shilmoqda...' : 'Materialni qo‘shish'}
          </button>
        </div>
      </form>

      <div className="adm-medialist">
        <div className="adm-medialist__head">
          <h4>Kurs materiallari</h4>
          <span>{materials.length} ta</span>
        </div>

        {materials.length === 0 ? (
          <div className="adm-emptylist">
            <FileText size={22} />
            <p>Hali material qo‘shilmagan. O‘quvchilarga foydali fayllarni shu yerdan biriktiring.</p>
          </div>
        ) : (
          materials.map((material, index) => (
            <article key={material.id} className="adm-media">
              <span className="adm-media__num">{String(index + 1).padStart(2, '0')}</span>
              <span className="adm-media__icon"><FileText size={17} /></span>
              <div className="adm-media__main">
                <strong>{material.title}</strong>
                <div className="adm-media__meta">
                  <span>{material.file ? `${material.original_name || material.file} · ${formatBytes(material.size)}` : 'Tashqi havola'}</span>
                </div>
              </div>
              <div className="adm-media__actions">
                {material.download_url && (
                  <a
                    className="adm-iconbtn adm-iconbtn--sm"
                    href={material.download_url}
                    target="_blank"
                    rel="noreferrer"
                    title="Materialni yuklab olish"
                    aria-label={`${material.title} materialini yuklab olish`}
                  >
                    <Download size={16} />
                  </a>
                )}
                <button
                  type="button"
                  className="adm-iconbtn adm-iconbtn--danger adm-iconbtn--sm"
                  onClick={() => setConfirm(material)}
                  title="Materialni o‘chirish"
                  aria-label={`${material.title} materialini o‘chirish`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <div className="adm-editor__foot">
        <button type="button" className="adm-btn adm-btn--ghost" onClick={closeFooter}>Yopish</button>
        <button type="button" className="adm-btn adm-btn--primary" onClick={() => { toast.push('Materiallar o‘zgarishlari saqlangan'); closeFooter?.(); }}>
          <Check size={16} /> Tayyor
        </button>
      </div>

      <ConfirmDialog
        open={Boolean(confirm)}
        title="Materialni o‘chirasizmi?"
        message={confirm ? `«${confirm.title}» materiali kursdan olib tashlanadi va o‘quvchilarga ko‘rinmaydi.` : ''}
        confirmLabel="Materialni o‘chirish"
        busy={deleting}
        onConfirm={handleDelete}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
