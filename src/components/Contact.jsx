import { useState } from 'react';
import { Check, Copy, Send, Sparkles } from 'lucide-react';
import Reveal from './Reveal.jsx';
import VenomButton from './VenomButton.jsx';
import { useToast } from '../context/ToastContext.jsx';

const TOPICS = ['Loyiha buyurtmasi', 'Kurs bo‘yicha savollar', 'Hamkorlik va mentorlik'];

function copyTextFallback(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  document.body.removeChild(area);
  return ok;
}

export default function Contact() {
  const toast = useToast();
  const [copied, setCopied] = useState(false);

  async function copyHandle() {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText('@Javohuzyt');
        ok = true;
      }
    } catch { ok = false; }
    if (!ok) ok = copyTextFallback('@Javohuzyt');
    if (ok) {
      setCopied(true);
      toast.push('Telegram username nusxalandi: @Javohuzyt');
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      toast.push('Nusxalab bo‘lmadi. Username: @Javohuzyt', 'info');
    }
  }

  return (
    <section className="contact" id="contact">
      <div className="container">
        <Reveal><span className="eyebrow"><i>04</i> Bog‘lanish</span></Reveal>

        <div className="contact__title-row">
          <Reveal delay={0.04}>
            <h2 className="contact__title">
              G‘oyangiz bormi?<br />
              <em>Keling, birga</em> quramiz.
            </h2>
          </Reveal>
          <Reveal delay={0.12} className="contact__stamp" aria-hidden="true">
            <span className="contact__stamp-ring">
              <Sparkles size={18} />
              <strong>Ochiq<br />muloqot</strong>
            </span>
          </Reveal>
        </div>

        <div className="contact__row">
          <Reveal delay={0.08} className="contact__text">
            <p>
              Kurs tanlashda ikkilanayapsizmi, yangi loyiha g‘oyasi bormi yoki shunchaki tajriba almashmoqchimisiz?
              Menga to‘g‘ridan-to‘g‘ri Telegram’da yozing — savollaringizga o‘zim javob beraman.
            </p>
            <div className="contact__topics">
              {TOPICS.map((topic) => <span key={topic}>{topic}</span>)}
            </div>
          </Reveal>

          <Reveal delay={0.14} className="contact__actions">
            <VenomButton href="https://t.me/Javohuzyt" icon={<Send size={17} />} size="lg">
              Telegramda yozish
            </VenomButton>
            <button type="button" className="contact__handle" onClick={copyHandle} aria-label="Telegram username nusxalash">
              <span className="contact__handle-label">Telegram</span>
              <strong>@Javohuzyt</strong>
              <span className={`contact__handle-copy ${copied ? 'is-copied' : ''}`}>
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </span>
            </button>
          </Reveal>
        </div>

        <div className="contact__words" aria-hidden="true">JAVOHIR</div>
      </div>
    </section>
  );
}
