import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight, FolderKanban, Gift, GraduationCap, LayoutDashboard, LogOut, RefreshCw, ShieldCheck, Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../lib/api.js';
import { formatDate, initials } from '../lib/format.js';
import AdminLogin from '../components/admin/AdminLogin.jsx';
import AdminDashboard from '../components/admin/AdminDashboard.jsx';
import AdminCourses from '../components/admin/AdminCourses.jsx';
import AdminPortfolio from '../components/admin/AdminPortfolio.jsx';
import AdminLessons from '../components/admin/AdminLessons.jsx';
import AdminUsers from '../components/admin/AdminUsers.jsx';

const NAV = [
  {
    id: 'dashboard', label: 'Boshqaruv', icon: LayoutDashboard,
    title: 'Boshqaruv paneli', desc: 'Sayt, kurslar va sotuvlar holati bir joyda.',
  },
  {
    id: 'courses', label: 'Kurslar', icon: GraduationCap,
    title: 'Kurslar', desc: 'Kurslarni qo‘shing, narx, video darslar va materiallarni boshqaring.',
  },
  {
    id: 'portfolio', label: 'Portfolio', icon: FolderKanban,
    title: 'Portfolio', desc: 'Loyihalarni boshqaring va yuklab olish turini belgilang.',
  },
  {
    id: 'lessons', label: 'Bepul darsliklar', icon: Gift,
    title: 'Bepul darsliklar', desc: 'Hamma uchun ochiq darslar va materiallarni boshqaring.',
  },
  {
    id: 'users', label: 'Foydalanuvchilar', icon: Users,
    title: 'Foydalanuvchilar', desc: 'Ro‘yxatdan o‘tganlar, ularning xaridlari va sarflagan summasi.',
  },
];

export default function AdminPage() {
  const { user, token, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="adm-gate">
        <span className="spinner spinner--lg" aria-hidden="true" />
        <p>Admin panel tekshirilmoqda...</p>
      </div>
    );
  }

  if (!user || user.role !== 'admin') {
    return <AdminLogin />;
  }

  return <AdminApp key={user.id} user={user} token={token} logout={logout} />;
}

function AdminApp({ user, token, logout }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState('dashboard');
  const [quick, setQuick] = useState({ tab: null, n: 0 });

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [lessons, setLessons] = useState([]);
  const [lessonsLoading, setLessonsLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  function handleAuthError(error) {
    if (error?.status === 401 || error?.status === 403) {
      toast.push('Admin sessiyasi tugagan. Iltimos, qaytadan kiring.', 'error');
      logout();
      return true;
    }
    return false;
  }

  async function fetchAdmin(path) {
    return api(path, { token });
  }

  async function loadStats(silent = false) {
    if (!silent) setStatsLoading(true);
    try {
      const res = await fetchAdmin('/api/admin/stats');
      setStats(res);
    } catch (error) {
      if (!handleAuthError(error)) toast.push(error.message || 'Statistika yuklanmadi', 'error');
    } finally {
      setStatsLoading(false);
    }
  }

  async function loadCourses(silent = false) {
    if (!silent) setCoursesLoading(true);
    try {
      const res = await fetchAdmin('/api/admin/courses');
      setCourses(res.courses || []);
    } catch (error) {
      if (!handleAuthError(error)) toast.push(error.message || 'Kurslarni yuklab bo‘lmadi', 'error');
    } finally {
      setCoursesLoading(false);
    }
  }

  async function loadProjects(silent = false) {
    if (!silent) setProjectsLoading(true);
    try {
      const res = await fetchAdmin('/api/admin/portfolio');
      setProjects(res.projects || []);
    } catch (error) {
      if (!handleAuthError(error)) toast.push(error.message || 'Portfolio loyihalarini yuklab bo‘lmadi', 'error');
    } finally {
      setProjectsLoading(false);
    }
  }

  async function loadLessons(silent = false) {
    if (!silent) setLessonsLoading(true);
    try {
      const res = await fetchAdmin('/api/admin/free-lessons');
      setLessons(res.lessons || []);
    } catch (error) {
      if (!handleAuthError(error)) toast.push(error.message || 'Bepul darsliklarni yuklab bo‘lmadi', 'error');
    } finally {
      setLessonsLoading(false);
    }
  }

  async function loadUsers(silent = false) {
    if (!silent) setUsersLoading(true);
    try {
      const res = await fetchAdmin('/api/admin/users');
      setUsers(res.users || []);
    } catch (error) {
      if (!handleAuthError(error)) toast.push(error.message || 'Foydalanuvchilarni yuklab bo‘lmadi', 'error');
    } finally {
      setUsersLoading(false);
    }
  }

  async function loadAll(silent = false) {
    await Promise.allSettled([
      loadStats(silent), loadCourses(silent), loadProjects(silent), loadLessons(silent), loadUsers(silent),
    ]);
  }

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      loadStats(), loadCourses(), loadProjects(), loadLessons(), loadUsers(),
    ]).then(() => { if (cancelled) { /* no-op */ } });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function refreshEverything() {
    if (refreshing) return;
    setRefreshing(true);
    await loadAll(true);
    setRefreshing(false);
    toast.push('Ma’lumotlar yangilandi', 'info', 2200);
  }

  function handleCoursesChanged() {
    loadCourses(true);
    loadStats(true);
  }

  function handlePortfolioChanged() {
    loadProjects(true);
    loadStats(true);
  }

  function handleLessonsChanged() {
    loadLessons(true);
    loadStats(true);
  }

  function goTo(nextTab) {
    setTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function quickCreate(nextTab) {
    setQuick((prev) => ({ tab: nextTab, n: prev.n + 1 }));
    setTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleLogout() {
    logout();
    navigate('/');
  }

  const active = NAV.find((item) => item.id === tab) || NAV[0];

  const counts = {
    courses: courses.length,
    portfolio: projects.length,
    lessons: lessons.length,
    users: users.filter((u) => u.role !== 'admin').length,
  };

  return (
    <div className="adm-shell">
      <aside className="adm-side">
        <div className="adm-side__top">
          <Link to="/" className="adm-side__brand" aria-label="Javohir saytiga o‘tish">
            <span className="brand__mark brand__mark--light">J<span className="brand__dot" /></span>
            <span className="brand__text">
              <strong>Javohir</strong>
              <small>boshqaruv paneli</small>
            </span>
          </Link>
          <div className="adm-side__mobile-actions">
            <Link to="/" className="adm-side__iconlink" aria-label="Saytga qaytish" title="Saytga qaytish">
              <ArrowUpRight size={17} />
            </Link>
            <button type="button" className="adm-side__iconlink" onClick={handleLogout} aria-label="Chiqish" title="Chiqish">
              <LogOut size={17} />
            </button>
          </div>
        </div>

        <nav className="adm-side__nav" aria-label="Admin bo‘limlari">
          <span className="adm-side__navlabel">Boshqaruv</span>
          {NAV.map((item) => {
            const Icon = item.icon;
            const isActive = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`adm-navbtn ${isActive ? 'is-active' : ''}`}
                onClick={() => goTo(item.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {counts[item.id] !== undefined && <em>{counts[item.id]}</em>}
              </button>
            );
          })}
        </nav>

        <div className="adm-side__tip">
          <ShieldCheck size={16} />
          <p>
            <strong>Tezkor ochish:</strong> saytning istalgan joyida <kbd>Shift</kbd> + <kbd>T</kbd> tugmalarini bosing.
          </p>
        </div>

        <div className="adm-side__user">
          <div className="adm-side__userinfo">
            <span className="avatar avatar--admin">{initials(user.name)}</span>
            <div>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
          </div>
          <div className="adm-side__useractions">
            <Link to="/" className="adm-side__link"><ArrowUpRight size={14} /> Saytga qaytish</Link>
            <button type="button" className="adm-side__link adm-side__link--danger" onClick={handleLogout}>
              <LogOut size={14} /> Chiqish
            </button>
          </div>
        </div>
      </aside>

      <main className="adm-main">
        <header className="adm-top">
          <div className="adm-top__text">
            <span className="mini-kicker">Admin panel · {active.label}</span>
            <h1>{active.title}</h1>
            <p>{active.desc}</p>
          </div>
          <div className="adm-top__actions">
            <span className="adm-top__date">{formatDate(new Date().toISOString())}</span>
            <button
              type="button"
              className="adm-btn adm-btn--ghost adm-btn--sm"
              onClick={refreshEverything}
              disabled={refreshing}
            >
              <RefreshCw size={15} className={refreshing ? 'is-spinning' : ''} />
              {refreshing ? 'Yangilanmoqda...' : 'Yangilash'}
            </button>
          </div>
        </header>

        <div className="adm-content">
          {tab === 'dashboard' && (
            <AdminDashboard
              data={stats}
              loading={statsLoading}
              onNavigate={goTo}
              onQuickCreate={quickCreate}
              onRefresh={refreshEverything}
            />
          )}
          {tab === 'courses' && (
            <AdminCourses
              token={token}
              courses={courses}
              loading={coursesLoading}
              onChanged={handleCoursesChanged}
              quickCreate={quick.tab === 'courses' ? quick.n : 0}
            />
          )}
          {tab === 'portfolio' && (
            <AdminPortfolio
              token={token}
              projects={projects}
              loading={projectsLoading}
              onChanged={handlePortfolioChanged}
              quickCreate={quick.tab === 'portfolio' ? quick.n : 0}
            />
          )}
          {tab === 'lessons' && (
            <AdminLessons
              token={token}
              lessons={lessons}
              loading={lessonsLoading}
              onChanged={handleLessonsChanged}
              quickCreate={quick.tab === 'lessons' ? quick.n : 0}
            />
          )}
          {tab === 'users' && (
            <AdminUsers users={users} loading={usersLoading} />
          )}
        </div>
      </main>
    </div>
  );
}
