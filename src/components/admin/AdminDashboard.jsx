import {
  ArrowUpRight, Download, FolderKanban, GraduationCap, Layers, Plus, RefreshCw,
  ShoppingBag, TrendingUp, Users, Wallet, Gift,
} from 'lucide-react';
import { formatDate, formatNumber, formatSom, formatSomShort, initials } from '../../lib/format.js';

const METHOD_LABEL = {
  demo: 'Demo', click: 'Click', payme: 'Payme', uzum: 'Uzum', karta: 'Karta',
};

function Skeleton({ className = '' }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export default function AdminDashboard({ data, loading, onNavigate, onQuickCreate, onRefresh }) {
  const s = data?.stats;
  const monthly = data?.monthly || [];
  const recent = data?.recent || [];
  const topCourses = data?.top_courses || [];

  if (loading && !data) {
    return (
      <div className="adm-dash">
        <Skeleton className="adm-skel adm-skel--hello" />
        <div className="adm-stats">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="adm-skel adm-skel--stat" />)}
        </div>
        <div className="adm-dash__cols">
          <Skeleton className="adm-skel adm-skel--panel" />
          <Skeleton className="adm-skel adm-skel--panel" />
        </div>
      </div>
    );
  }

  if (!s) {
    return (
      <div className="adm-empty">
        <span className="adm-empty__icon"><TrendingUp size={24} /></span>
        <h3>Statistika yuklanmadi</h3>
        <p>Server bilan aloqa bo‘lmadi yoki ma’lumot olishda xatolik yuz berdi.</p>
        <button type="button" className="adm-btn adm-btn--primary" onClick={onRefresh}>
          <RefreshCw size={15} /> Qayta yuklash
        </button>
      </div>
    );
  }

  const maxRevenue = Math.max(...monthly.map((m) => m.revenue), 1);
  const maxTopRevenue = Math.max(...topCourses.map((c) => c.revenue), 1);
  const today = formatDate(new Date().toISOString());

  const cards = [
    {
      id: 'revenue',
      label: 'Umumiy daromad',
      value: formatSom(s.revenue),
      icon: <Wallet size={19} />,
      tone: 'ink',
      foot: <>O‘rtacha buyurtma: <strong>{formatSom(s.avg_order)}</strong></>,
    },
    {
      id: 'users',
      label: 'Foydalanuvchilar',
      value: formatNumber(s.total_users),
      icon: <Users size={19} />,
      tone: 'lime',
      foot: <>So‘nggi 30 kunda: <strong>+{formatNumber(s.new_users_30d)}</strong> yangi hisob</>,
    },
    {
      id: 'purchases',
      label: 'Sotuvlar',
      value: formatNumber(s.total_purchases),
      icon: <ShoppingBag size={19} />,
      tone: 'paper',
      foot: <>To‘langan xaridlar · <strong>{s.total_purchases ? formatNumber(s.total_purchases) : 0} ta</strong></>,
    },
    {
      id: 'content',
      label: 'Kontent',
      value: `${formatNumber(s.total_courses)} kurs`,
      icon: <Layers size={19} />,
      tone: 'paper',
      foot: <><strong>{s.total_projects}</strong> loyiha · <strong>{s.total_lessons}</strong> bepul dars</>,
    },
  ];

  const mini = [
    { label: 'Yuklab olishlar', value: formatNumber(s.total_downloads), icon: <Download size={16} /> },
    { label: 'Yangi userlar (30 kun)', value: `+${formatNumber(s.new_users_30d)}`, icon: <Users size={16} /> },
    { label: 'Kurslar', value: formatNumber(s.total_courses), icon: <GraduationCap size={16} /> },
    { label: 'Portfolio loyihalari', value: formatNumber(s.total_projects), icon: <FolderKanban size={16} /> },
    { label: 'Bepul darsliklar', value: formatNumber(s.total_lessons), icon: <Gift size={16} /> },
  ];

  return (
    <div className="adm-dash">
      <section className="adm-hello">
        <div className="adm-hello__copy">
          <span className="mini-kicker mini-kicker--light">{today}</span>
          <h2>Xayrli kun, Javohir!</h2>
          <p>
            Bugun saytda <strong>{formatNumber(s.total_users)}</strong> foydalanuvchi,{' '}
            <strong>{formatNumber(s.total_courses)}</strong> kurs va{' '}
            <strong>{formatNumber(s.total_lessons)}</strong> bepul darslik mavjud. Jami{' '}
            <strong>{formatSom(s.revenue)}</strong> daromad qayd etilgan.
          </p>
        </div>
        <div className="adm-hello__actions">
          <button type="button" className="adm-btn adm-btn--lime" onClick={() => onQuickCreate('courses')}>
            <Plus size={16} /> Yangi kurs
          </button>
          <button type="button" className="adm-btn adm-btn--glass" onClick={() => onQuickCreate('portfolio')}>
            <Plus size={16} /> Portfolio loyihasi
          </button>
          <button type="button" className="adm-btn adm-btn--glass" onClick={() => onQuickCreate('lessons')}>
            <Plus size={16} /> Bepul dars
          </button>
        </div>
      </section>

      <section className="adm-stats" aria-label="Asosiy ko‘rsatkichlar">
        {cards.map((card, index) => (
          <article key={card.id} className={`adm-stat adm-stat--${card.tone}`} style={{ '--i': index }}>
            <div className="adm-stat__top">
              <span className="adm-stat__icon">{card.icon}</span>
              <span className="adm-stat__index">0{index + 1}</span>
            </div>
            <span className="adm-stat__label">{card.label}</span>
            <strong className="adm-stat__value">{card.value}</strong>
            <p className="adm-stat__foot">{card.foot}</p>
          </article>
        ))}
      </section>

      <section className="adm-mini" aria-label="Qo‘shimcha ko‘rsatkichlar">
        {mini.map((item) => (
          <div key={item.label} className="adm-mini__item">
            <span className="adm-mini__icon">{item.icon}</span>
            <div>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          </div>
        ))}
      </section>

      <div className="adm-dash__cols">
        <section className="adm-panel adm-panel--chart">
          <header className="adm-panel__head">
            <div>
              <span className="mini-kicker">So‘nggi 6 oy</span>
              <h3>Oylik daromad dinamikasi</h3>
            </div>
            <span className="adm-panel__badge">
              <TrendingUp size={14} /> Jami {formatSomShort(s.revenue)} so‘m
            </span>
          </header>

          <div className="adm-chart" role="img" aria-label="So‘nggi olti oylik daromad ustunli diagrammasi">
            <div className="adm-chart__grid" aria-hidden="true"><i /><i /><i /><i /></div>
            <div className="adm-chart__bars">
              {monthly.map((m, index) => {
                const pct = m.revenue > 0 ? Math.max(5, Math.round((m.revenue / maxRevenue) * 100)) : 2;
                const current = index === monthly.length - 1;
                return (
                  <div
                    key={`${m.label}-${m.year}`}
                    className={`adm-chart__col ${current ? 'is-current' : ''} ${m.revenue === 0 ? 'is-empty' : ''}`}
                    title={`${m.label} ${m.year}: ${formatSom(m.revenue)} · ${m.orders} ta buyurtma`}
                  >
                    <span className="adm-chart__val">
                      {m.revenue > 0 ? formatSomShort(m.revenue) : '—'}
                    </span>
                    <div className="adm-chart__track">
                      <div className="adm-chart__bar" style={{ height: `${pct}%` }}>
                        <i />
                      </div>
                    </div>
                    <span className="adm-chart__label">
                      {m.label}
                      <small>{m.orders} ta</small>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <footer className="adm-chart__foot">
            <span><i className="dot dot--ink" /> Daromad (so‘m)</span>
            <span><i className="dot dot--lime" /> Joriy oy</span>
            <span className="adm-chart__hint">Ustun ustiga sichqonchani olib kelib aniq summani ko‘ring</span>
          </footer>
        </section>

        <section className="adm-panel adm-panel--top">
          <header className="adm-panel__head">
            <div>
              <span className="mini-kicker">Sotuv yetakchilari</span>
              <h3>Eng yaxshi kurslar</h3>
            </div>
            <button type="button" className="adm-linkbtn" onClick={() => onNavigate('courses')}>
              Barchasi <ArrowUpRight size={14} />
            </button>
          </header>

          {topCourses.length === 0 ? (
            <p className="adm-muted">Kurslar hali qo‘shilmagan.</p>
          ) : (
            <div className="adm-rank">
              {topCourses.map((course, index) => (
                <div key={course.id} className="adm-rank__row">
                  <span className="adm-rank__rank">{String(index + 1).padStart(2, '0')}</span>
                  <div className="adm-rank__cover">
                    {course.cover ? <img src={course.cover} alt="" /> : <span>J</span>}
                  </div>
                  <div className="adm-rank__text">
                    <strong>{course.title}</strong>
                    <div className="adm-rank__bar">
                      <i style={{ width: `${Math.max(4, Math.round((course.revenue / maxTopRevenue) * 100))}%` }} />
                    </div>
                    <span>{course.sales} ta sotuv · {formatSom(course.price)}</span>
                  </div>
                  <div className="adm-rank__sum">
                    <strong>{formatSomShort(course.revenue)}</strong>
                    <span>so‘m</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <footer className="adm-panel__foot">
            <button type="button" className="adm-btn adm-btn--primary adm-btn--full" onClick={() => onQuickCreate('courses')}>
              <Plus size={15} /> Yangi kurs qo‘shish
            </button>
          </footer>
        </section>
      </div>

      <section className="adm-panel adm-panel--recent">
        <header className="adm-panel__head">
          <div>
            <span className="mini-kicker">Jonli oqim</span>
            <h3>So‘nggi xaridlar</h3>
          </div>
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={onRefresh}>
            <RefreshCw size={14} /> Yangilash
          </button>
        </header>

        {recent.length === 0 ? (
          <div className="adm-empty adm-empty--inline">
            <span className="adm-empty__icon"><ShoppingBag size={22} /></span>
            <h4>Hali xaridlar yo‘q</h4>
            <p>Birinchi kurs sotilgach, bu yerda avtomatik paydo bo‘ladi.</p>
          </div>
        ) : (
          <>
            <div className="adm-recent__head" aria-hidden="true">
              <span>Foydalanuvchi</span>
              <span>Kurs</span>
              <span>To‘lov</span>
              <span>Summa</span>
              <span>Sana</span>
            </div>
            <div className="adm-recent">
              {recent.map((row) => (
                <article key={`${row.payment_ref || row.created_at}-${row.user_email}`} className="adm-recent__row">
                  <div className="adm-recent__user">
                    <span className="avatar avatar--sm">{initials(row.user_name)}</span>
                    <div>
                      <strong>{row.user_name}</strong>
                      <span>{row.user_email}</span>
                    </div>
                  </div>
                  <div className="adm-recent__course">
                    <span className="adm-recent__cell-label">Kurs</span>
                    <strong>{row.course_title}</strong>
                  </div>
                  <div className="adm-recent__method">
                    <span className="adm-recent__cell-label">To‘lov</span>
                    <span className="adm-method">{METHOD_LABEL[row.payment_method] || row.payment_method}</span>
                    <small>{row.payment_ref}</small>
                  </div>
                  <div className="adm-recent__amount">
                    <span className="adm-recent__cell-label">Summa</span>
                    <strong>{formatSom(row.amount)}</strong>
                  </div>
                  <div className="adm-recent__date">
                    <span className="adm-recent__cell-label">Sana</span>
                    <span>{formatDate(row.created_at)}</span>
                    <em>To‘langan</em>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
