import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, WifiOff } from 'lucide-react';
import Header from '../components/Header.jsx';
import Hero from '../components/Hero.jsx';
import About from '../components/About.jsx';
import PortfolioSection from '../components/PortfolioSection.jsx';
import CoursesSection from '../components/CoursesSection.jsx';
import Contact from '../components/Contact.jsx';
import Footer from '../components/Footer.jsx';
import AuthModal from '../components/AuthModal.jsx';
import CourseModal from '../components/CourseModal.jsx';
import PlayerModal from '../components/PlayerModal.jsx';
import CheckoutModal from '../components/CheckoutModal.jsx';
import MyCoursesModal from '../components/MyCoursesModal.jsx';
import ProjectModal from '../components/ProjectModal.jsx';
import LessonModal from '../components/LessonModal.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const MARQUEE_ITEMS = [
  'Frontend arxitektura', 'React & Next.js', '3D & WebGL', 'AI integratsiya',
  'UI/UX dizayn', 'Tez va optimallashtirilgan', 'G‘oyadan mahsulotgacha',
];

function Marquee() {
  const row = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];
  return (
    <div className="marquee-wrap" aria-hidden="true">
      <div className="marquee">
        <div className="marquee__track">
          {row.map((item, index) => (
            <span key={`${item}-${index}`} className="marquee__item">
              {item}
              <i className="marquee__star">✳</i>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { user, token, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [reloadKey, setReloadKey] = useState(0);
  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState('');
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [lessons, setLessons] = useState([]);
  const [lessonsLoading, setLessonsLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authReason, setAuthReason] = useState('');
  const pendingBuyRef = useRef(null);

  const [selectedCourse, setSelectedCourse] = useState(null);
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [playerCourse, setPlayerCourse] = useState(null);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [checkoutCourse, setCheckoutCourse] = useState(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [purchases, setPurchases] = useState([]);
  const [purchasesLoading, setPurchasesLoading] = useState(false);

  const [selectedProject, setSelectedProject] = useState(null);
  const [projectOpen, setProjectOpen] = useState(false);
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [lessonOpen, setLessonOpen] = useState(false);

  // Catalog data
  useEffect(() => {
    let cancelled = false;
    setCoursesLoading(true);
    setCoursesError('');
    api('/api/courses', { token: token || '' })
      .then((data) => { if (!cancelled) setCourses(data.courses || []); })
      .catch((error) => { if (!cancelled) setCoursesError(error.message || 'Kurslarni yuklab bo‘lmadi'); })
      .finally(() => { if (!cancelled) setCoursesLoading(false); });
    return () => { cancelled = true; };
  }, [token, reloadKey]);

  useEffect(() => {
    let cancelled = false;
    setProjectsLoading(true);
    setLessonsLoading(true);
    setCatalogError('');
    Promise.all([api('/api/portfolio'), api('/api/free-lessons')])
      .then(([projectData, lessonData]) => {
        if (cancelled) return;
        setProjects(projectData.projects || []);
        setLessons(lessonData.lessons || []);
      })
      .catch((error) => {
        if (!cancelled) setCatalogError(error.message || 'Ma’lumotlarni yuklab bo‘lmadi');
      })
      .finally(() => {
        if (cancelled) return;
        setProjectsLoading(false);
        setLessonsLoading(false);
      });
    return () => { cancelled = true; };
  }, [reloadKey]);

  // Clear private data on logout
  useEffect(() => {
    if (!user) {
      setPurchases([]);
      setLibraryOpen(false);
    }
  }, [user]);

  // Shift + T opens the separate admin panel (ignored while typing in fields)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code !== 'KeyT' && e.key?.toLowerCase() !== 't') return;
      const el = e.target;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      e.preventDefault();
      navigate('/admin');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  const loadPurchases = useCallback(async () => {
    if (!token) {
      setPurchases([]);
      return [];
    }
    setPurchasesLoading(true);
    try {
      const data = await api('/api/me/purchases', { token });
      setPurchases(data.purchases || []);
      return data.purchases || [];
    } catch (error) {
      if (error?.status === 401) logout();
      else toast.push(error.message || 'Kurslarni yuklab bo‘lmadi', 'error');
      return [];
    } finally {
      setPurchasesLoading(false);
    }
  }, [token, logout, toast]);

  function openAuth(mode = 'login', reason = '') {
    setAuthMode(mode);
    setAuthReason(reason);
    setAuthOpen(true);
  }

  function closeAuth() {
    setAuthOpen(false);
    setAuthReason('');
    pendingBuyRef.current = null;
  }

  function openCourse(course) {
    setSelectedCourse(course);
    setCourseModalOpen(true);
  }

  function openPlayer(course) {
    setPlayerCourse(course);
    setPlayerOpen(true);
    setCourseModalOpen(false);
    setLibraryOpen(false);
    setCheckoutOpen(false);
  }

  function handleBuy(course) {
    if (!user) {
      pendingBuyRef.current = course;
      setCourseModalOpen(false);
      setPlayerOpen(false);
      openAuth('login', `«${course.title}» kursini sotib olish uchun avval hisobingizga kiring yoki ro‘yxatdan o‘ting.`);
      return;
    }
    if (course.has_access) {
      openPlayer(course);
      return;
    }
    setCourseModalOpen(false);
    setPlayerOpen(false);
    setLibraryOpen(false);
    setCheckoutCourse(course);
    setCheckoutOpen(true);
  }

  async function handleAuthSuccess() {
    setAuthOpen(false);
    setAuthReason('');
    const pending = pendingBuyRef.current;
    pendingBuyRef.current = null;
    if (!pending) return;

    const list = await loadPurchases();
    const owned = list.find((item) => item.course?.id === pending.id);
    if (owned?.course) {
      openPlayer(owned.course);
    } else {
      const fresh = courses.find((c) => c.id === pending.id) || pending;
      setCheckoutCourse(fresh);
      setCheckoutOpen(true);
    }
  }

  async function handleOpenMyCourses() {
    if (!user) {
      openAuth('login', 'Kurslaringizni ko‘rish uchun avval hisobingizga kiring.');
      return;
    }
    setLibraryOpen(true);
    await loadPurchases();
  }

  function handlePaid(data) {
    setCheckoutOpen(false);
    if (data?.alreadyOwned) {
      loadPurchases().then((list) => {
        const found = list.find((item) => item.course?.id === checkoutCourse?.id);
        if (found?.course) openPlayer(found.course);
      });
      return;
    }
    if (!data?.course) return;
    const updated = data.course;
    setCourses((prev) => prev.map((course) => (course.id === updated.id ? updated : course)));
    setSelectedCourse((prev) => (prev?.id === updated.id ? updated : prev));
    setPurchases((prev) => [
      {
        id: data.purchase?.id || Date.now(),
        amount: data.purchase?.amount ?? updated.price,
        status: data.purchase?.status || 'paid',
        created_at: data.purchase?.created_at || new Date().toISOString(),
        course: updated,
      },
      ...prev.filter((item) => item.course?.id !== updated.id),
    ]);
    openPlayer(updated);
    loadPurchases();
  }

  function openProject(project) {
    setSelectedProject(project);
    setProjectOpen(true);
  }

  function openLesson(lesson) {
    setSelectedLesson(lesson);
    setLessonOpen(true);
  }

  async function handleExploreCourses() {
    setLibraryOpen(false);
    window.setTimeout(() => {
      document.getElementById('kurslar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
  }

  const dataError = coursesError || catalogError;

  return (
    <div className="page">
      <Header
        onOpenAuth={openAuth}
        onOpenMyCourses={handleOpenMyCourses}
        onOpenAdmin={() => navigate('/admin')}
      />

      <main>
        <Hero />
        <Marquee />

        {dataError && (
          <div className="container">
            <div className="data-alert" role="alert">
              <span className="data-alert__icon"><WifiOff size={18} /></span>
              <div>
                <strong>Ma’lumotlarni yuklab bo‘lmadi</strong>
                <span>{dataError}. Server ishlayotganini tekshirib, qayta urinib ko‘ring.</span>
              </div>
              <button type="button" className="btn btn--dark btn--sm" onClick={() => setReloadKey((k) => k + 1)}>
                <RefreshCw size={14} /> Qayta urinish
              </button>
            </div>
          </div>
        )}

        <About />

        <PortfolioSection projects={projects} loading={projectsLoading} onOpenProject={openProject} />

        <CoursesSection
          courses={courses}
          loading={coursesLoading}
          lessons={lessons}
          lessonsLoading={lessonsLoading}
          onOpenCourse={openCourse}
          onBuy={handleBuy}
          onOpenPlayer={openPlayer}
          onOpenLesson={openLesson}
        />

        <Contact />
      </main>

      <Footer />

      <AuthModal
        open={authOpen}
        mode={authMode}
        onModeChange={setAuthMode}
        onClose={closeAuth}
        onSuccess={handleAuthSuccess}
        reason={authReason}
      />
      <CourseModal
        open={courseModalOpen}
        course={selectedCourse}
        onClose={() => setCourseModalOpen(false)}
        onBuy={handleBuy}
        onOpenPlayer={openPlayer}
      />
      <PlayerModal
        open={playerOpen}
        course={playerCourse}
        onClose={() => setPlayerOpen(false)}
        onBuy={handleBuy}
      />
      <CheckoutModal
        open={checkoutOpen}
        course={checkoutCourse}
        onClose={() => setCheckoutOpen(false)}
        onPaid={handlePaid}
      />
      <MyCoursesModal
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        purchases={purchases}
        loading={purchasesLoading}
        onOpenCourse={openPlayer}
        onExplore={handleExploreCourses}
      />
      <ProjectModal
        open={projectOpen}
        project={selectedProject}
        onClose={() => setProjectOpen(false)}
      />
      <LessonModal
        open={lessonOpen}
        lesson={selectedLesson}
        onClose={() => setLessonOpen(false)}
      />
    </div>
  );
}
