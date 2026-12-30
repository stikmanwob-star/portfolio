import { ArrowUpRight, BadgeCheck, Headphones, Layers, Sparkles, Zap } from 'lucide-react';
import Reveal from './Reveal.jsx';
import CountUp from './CountUp.jsx';

const SKILLS = ['React', 'Next.js', 'JavaScript', 'Node.js', 'Three.js', 'Python', 'FastAPI', 'Figma', 'UI/UX', 'AI integratsiya'];

const STATS = [
  {
    className: 'stat-card stat-card--ink',
    value: <CountUp to={3} suffix="+" />,
    label: 'yil tajriba',
    note: 'Frontend, backend va AI yo‘nalishlarida amaliy ish.',
    icon: <Zap size={18} />,
  },
  {
    className: 'stat-card stat-card--lime',
    value: <CountUp to={7} />,
    label: 'xalqaro mijoz',
    note: 'Xorijiy startap va kompaniyalar bilan muvaffaqiyatli loyihalar.',
    icon: <Sparkles size={18} />,
  },
  {
    className: 'stat-card stat-card--paper',
    value: <CountUp to={20} suffix="+" />,
    label: 'mamnun O‘zbek mijozlari',
    note: 'Mahalliy brendlar va tadbirkorlar uchun yaratilgan yechimlar.',
    icon: <BadgeCheck size={18} />,
  },
  {
    className: 'stat-card stat-card--paper stat-card--exp',
    value: <span className="stat-card__script">Kuchli</span>,
    label: 'tajriba',
    note: 'Murakkab vazifalarni sodda, tushunarli yechimga aylantiraman.',
    icon: <Layers size={18} />,
  },
];

export default function About() {
  return (
    <section className="about section" id="about">
      <div className="container">
        <div className="section-top">
          <Reveal><span className="eyebrow"><i>01</i> Men haqimda</span></Reveal>
          <div className="section-top__row">
            <Reveal delay={0.05}>
              <h2 className="section-title">
                Kod yozaman.<br />
                <em>Natija</em> beraman.
              </h2>
            </Reveal>
            <Reveal delay={0.12} className="section-top__text">
              <p>
                Men uchun dasturlash — bu shunchaki kod emas, balki odamlar hayotini osonlashtiradigan mahsulot yaratish.
                Har bir loyihaga biznes maqsadini tushunib kirishaman va natijani o‘lchab boraman.
              </p>
            </Reveal>
          </div>
        </div>

        <div className="about__grid">
          <Reveal className="about__story">
            <div className="about__photo">
              <img src="/assets/img/about-workspace.jpg" alt="Javohirning ish stoli va dasturlash muhiti" loading="lazy" />
              <div className="about__photo-badge">
                <span className="status-dot" />
                <div>
                  <strong>Doimiy o‘rganish</strong>
                  <small>Yangi texnologiyalar — yangi imkoniyatlar</small>
                </div>
              </div>
            </div>

            <p className="about__text">
              Uch yildan beri veb-ilovalar, mobil interfeyslar va sun’iy intellektga asoslangan mahsulotlar ustida ishlayman.
              Menga ishonib topshirilgan har bir loyihada <strong>aniqlik, tezlik va estetik</strong> uyg‘unligiga erishishga harakat qilaman.
            </p>
            <p className="about__text about__text--muted">
              Endi shu tajribani tizimlashtirib, kurslar orqali sizga uzataman: har bir dars amaliyotga asoslangan, ortiqcha nazariyasiz.
            </p>

            <div className="about__skills" aria-label="Ko‘nikmalar">
              {SKILLS.map((skill) => <span key={skill} className="skill-pill">{skill}</span>)}
            </div>

            <div className="about__sound">
              <span className="about__sound-icon"><Headphones size={19} /></span>
              <div className="about__sound-text">
                <strong>Ish jarayoni saundtreki</strong>
                <span>Yuqoridagi «Musiqa» tugmasini bosing — sahifa uchun maxsus yaratilgan ambient ohanglar jonlanadi.</span>
              </div>
              <span className="eq" aria-hidden="true"><i /><i /><i /><i /></span>
            </div>

            <a href="#portfolio" className="about__link">
              Eng yaxshi ishlarimni ko‘ring <ArrowUpRight size={17} />
            </a>
          </Reveal>

          <div className="about__stats">
            {STATS.map((stat, index) => (
              <Reveal key={stat.label} className={stat.className} delay={0.06 + index * 0.07} y={34}>
                <div className="stat-card__top">
                  <span className="stat-card__icon">{stat.icon}</span>
                  <span className="stat-card__index">0{index + 1}</span>
                </div>
                <div className="stat-card__value">{stat.value}</div>
                <div className="stat-card__label">{stat.label}</div>
                <p className="stat-card__note">{stat.note}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
