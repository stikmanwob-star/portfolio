import { useMemo, useState } from 'react';
import { Search, ShoppingBag, UserRound, Users, Wallet, X } from 'lucide-react';
import { formatDate, formatNumber, formatSom, initials } from '../../lib/format.js';

export default function AdminUsers({ users = [], loading = false }) {
  const [query, setQuery] = useState('');
  const [onlyBuyers, setOnlyBuyers] = useState(false);

  const stats = useMemo(() => {
    const clients = users.filter((u) => u.role !== 'admin');
    const buyers = clients.filter((u) => Number(u.purchases_count) > 0);
    const revenue = users.reduce((sum, u) => sum + Number(u.total_spent || 0), 0);
    return { total: clients.length, buyers: buyers.length, revenue };
  }, [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (onlyBuyers && Number(u.purchases_count) === 0) return false;
      if (!q) return true;
      return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    });
  }, [users, query, onlyBuyers]);

  return (
    <div className="adm-page">
      <div className="adm-users-summary">
        <div className="adm-users-summary__item">
          <span className="adm-users-summary__icon"><Users size={17} /></span>
          <div><span>Ro‘yxatdan o‘tganlar</span><strong>{formatNumber(stats.total)}</strong></div>
        </div>
        <div className="adm-users-summary__item">
          <span className="adm-users-summary__icon"><ShoppingBag size={17} /></span>
          <div><span>Kurs sotib olganlar</span><strong>{formatNumber(stats.buyers)}</strong></div>
        </div>
        <div className="adm-users-summary__item">
          <span className="adm-users-summary__icon"><Wallet size={17} /></span>
          <div><span>Jami xaridlar</span><strong>{formatSom(stats.revenue)}</strong></div>
        </div>
      </div>

      <div className="adm-toolbar">
        <label className="adm-search">
          <Search size={16} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ism yoki email bo‘yicha qidirish..."
            aria-label="Foydalanuvchilarni qidirish"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Qidiruvni tozalash"><X size={15} /></button>
          )}
        </label>
        <button
          type="button"
          className={`adm-togglechip ${onlyBuyers ? 'is-active' : ''}`}
          onClick={() => setOnlyBuyers((v) => !v)}
          aria-pressed={onlyBuyers}
        >
          Faqat xarid qilganlar
          <span>{formatNumber(stats.buyers)}</span>
        </button>
      </div>

      {loading && users.length === 0 ? (
        <div className="adm-users">
          {[0, 1, 2, 3].map((i) => <div key={i} className="adm-user-row adm-user-row--skeleton skeleton" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="adm-empty">
          <span className="adm-empty__icon"><UserRound size={24} /></span>
          <h3>{users.length === 0 ? 'Foydalanuvchilar hali yo‘q' : 'Hech narsa topilmadi'}</h3>
          <p>
            {users.length === 0
              ? 'Foydalanuvchilar saytda ro‘yxatdan o‘tishi bilan shu ro‘yxatda paydo bo‘ladi.'
              : 'Qidiruv so‘zini o‘zgartirib ko‘ring yoki filtrni o‘chiring.'}
          </p>
          {(query || onlyBuyers) && (
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => { setQuery(''); setOnlyBuyers(false); }}>
              Filtrni tozalash
            </button>
          )}
        </div>
      ) : (
        <div className="adm-users">
          <div className="adm-users__head" aria-hidden="true">
            <span>Foydalanuvchi</span>
            <span>Rol</span>
            <span>Ro‘yxatdan o‘tgan</span>
            <span>Xaridlar</span>
            <span>Sarflagan summasi</span>
          </div>
          {filtered.map((u) => {
            const count = Number(u.purchases_count) || 0;
            return (
              <article key={u.id} className="adm-user-row">
                <div className="adm-user-row__user">
                  <span className={`avatar ${u.role === 'admin' ? 'avatar--admin' : ''}`}>{initials(u.name)}</span>
                  <div>
                    <strong>{u.name}{u.role === 'admin' ? ' (siz)' : ''}</strong>
                    <span>{u.email}</span>
                  </div>
                </div>
                <div className="adm-user-row__role">
                  <span className="adm-user-row__cell-label">Rol</span>
                  {u.role === 'admin'
                    ? <span className="adm-flag adm-flag--dark">Admin</span>
                    : <span className="adm-flag adm-flag--muted">O‘quvchi</span>}
                </div>
                <div className="adm-user-row__date">
                  <span className="adm-user-row__cell-label">Ro‘yxatdan o‘tgan</span>
                  <span>{formatDate(u.created_at)}</span>
                </div>
                <div className="adm-user-row__count">
                  <span className="adm-user-row__cell-label">Xaridlar</span>
                  <strong>{count || '—'}</strong>
                  {count > 0 && <small>ta kurs</small>}
                </div>
                <div className="adm-user-row__spent">
                  <span className="adm-user-row__cell-label">Sarflagan</span>
                  <strong>{count > 0 ? formatSom(u.total_spent) : '—'}</strong>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
