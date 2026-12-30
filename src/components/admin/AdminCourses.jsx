import { useEffect, useRef, useState } from 'react';
import {
  BookOpen, EyeOff, FileText, Pencil, PlayCircle, Plus, Sparkles, Star, Trash2,
} from 'lucide-react';
import CourseEditor from './CourseEditor.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import Cover from '../Cover.jsx';
import { api } from '../../lib/api.js';
import { formatSom } from '../../lib/format.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function AdminCourses({ token, courses = [], loading = false, onChanged, quickCreate = 0 }) {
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

  function openEdit(course) {
    setEditing(course);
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
      const res = await api(`/api/admin/courses/${confirm.id}`, { method: 'DELETE', token });
      toast.push(res?.message || 'Kurs o‘chirildi');
      setConfirm(null);
      onChanged?.();
    } catch (error) {
      toast.push(error.message || 'Kursni o‘chirib bo‘lmadi', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="adm-page">
      <div className="adm-page__bar">
        <div className="adm-page__bar-text">
          <strong>{courses.length} ta kurs</strong>
          <span>Kursni tahrirlash uchun «Tahrirlash» tugmasini bosing.</span>
        </div>
        <button type="button" className="adm-btn adm-btn--primary" onClick={openNew}>
          <Plus size={16} /> Yangi kurs qo‘shish
        </button>
      </div>

      {loading && courses.length === 0 ? (
        <div className="adm-rows">
          {[0, 1, 2].map((i) => <div key={i} className="adm-row adm-row--skeleton skeleton" />)}
        </div>
      ) : courses.length === 0 ? (
        <div className="adm-empty">
          <span className="adm-empty__icon"><BookOpen size={26} /></span>
          <h3>Hali kurslar yo‘q</h3>
          <p>Birinchi kursingizni qo‘shing: nom, narx va tavsifni kiriting, so‘ng video darslar hamda materiallarni yuklang.</p>
          <button type="button" className="adm-btn adm-btn--primary" onClick={openNew}>
            <Plus size={16} /> Yangi kurs qo‘shish
          </button>
        </div>
      ) : (
        <div className="adm-rows">
          {courses.map((course) => (
            <article key={course.id} className={`adm-row adm-course ${course.published ? '' : 'is-draft'}`}>
              <div className="adm-course__cover">
                <Cover src={course.cover} alt={course.title} letter={course.title?.[0] || 'K'} />
              </div>

              <div className="adm-course__main">
                <div className="adm-course__title">
                  <h4>{course.title}</h4>
                  <div className="adm-course__flags">
                    {course.featured && <span className="adm-flag adm-flag--lime"><Sparkles size={12} /> Tanlangan</span>}
                    {course.published
                      ? <span className="adm-flag adm-flag--ok">Saytda ochiq</span>
                      : <span className="adm-flag adm-flag--muted"><EyeOff size={12} /> Yashirilgan</span>}
                  </div>
                </div>
                <p className="adm-course__sub">{course.subtitle || 'Qisqa tavsif kiritilmagan'}</p>
                <div className="adm-course__meta">
                  <span>{course.category || 'Kategoriyasiz'}</span>
                  <i />
                  <span>{course.level || 'Daraja ko‘rsatilmagan'}</span>
                  <i />
                  <span><PlayCircle size={13} /> {course.videos?.length || 0} video</span>
                  <span><FileText size={13} /> {course.materials?.length || 0} material</span>
                </div>
              </div>

              <div className="adm-course__price">
                <span className="adm-course__cell-label">Narx</span>
                <strong>{formatSom(course.price)}</strong>
                {course.old_price && course.old_price > course.price && <s>{formatSom(course.old_price)}</s>}
              </div>

              <div className="adm-course__actions">
                <button type="button" className="adm-btn adm-btn--primary adm-btn--sm" onClick={() => openEdit(course)}>
                  <Pencil size={14} /> Tahrirlash
                </button>
                <button
                  type="button"
                  className="adm-iconbtn adm-iconbtn--danger"
                  onClick={() => setConfirm(course)}
                  aria-label={`${course.title} kursini o‘chirish`}
                  title="Kursni o‘chirish"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="adm-tip">
        <Star size={15} />
        <p>
          «Tanlangan» belgisi qo‘yilgan kurs saytda katta yashil kartada ko‘rsatiladi va uning «Sotib olish» tugmasi jonli
          qora «Venom» tugmasiga aylanadi. «Yashirilgan» kurs saytda ko‘rinmaydi, lekin admin panelda saqlanib turadi.
        </p>
      </div>

      <CourseEditor
        key={`${editorKey}-${editing?.id ?? 'new'}`}
        open={drawerOpen}
        course={editing}
        token={token}
        onClose={() => setDrawerOpen(false)}
        onChanged={onChanged}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        title="Kursni o‘chirasizmi?"
        message={confirm ? `«${confirm.title}» kursi, uning barcha video darslari, materiallari va sotuv tarixi butunlay o‘chib ketadi. Bu amalni ortga qaytarib bo‘lmaydi.` : ''}
        confirmLabel="Kursni o‘chirish"
        busy={deleting}
        onConfirm={handleDelete}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
