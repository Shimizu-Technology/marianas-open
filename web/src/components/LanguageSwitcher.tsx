import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { flagComponents } from './flags';

const languages = [
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'ko', label: '한국어' },
  { code: 'tl', label: 'Filipino' },
  { code: 'zh', label: '简体中文' },
  { code: 'zh-Hant', label: '繁體中文' },
  { code: 'pt', label: 'Português' },
];

export default function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const current = languages.find((l) => l.code === i18n.language) || languages[0];
  const CurrentFlag = flagComponents[current.code];

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div ref={ref} className="relative" onKeyDown={event => {
      if (event.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus(); }
    }}>
      <button
        onClick={() => setOpen(!open)}
        className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded px-2 hover:bg-ink-3"
        aria-label={`${t('nav.language')}: ${current.label}`}
        aria-expanded={open}
        aria-controls="language-options"
      >
        {CurrentFlag && <CurrentFlag className="w-6 h-[18px]" />}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div id="language-options" className="absolute right-0 top-full mt-1 z-50 min-w-48 rounded-b bg-white py-2 text-ink shadow-[0_18px_40px_rgb(11_18_51/0.35)]">
          {languages.map((lang) => {
            const Flag = flagComponents[lang.code];
            const isActive = i18n.language === lang.code;
            return (
              <button
                key={lang.code}
                onClick={() => { i18n.changeLanguage(lang.code); setOpen(false); }}
                lang={lang.code}
                aria-current={isActive || undefined}
                className={`flex min-h-11 w-full items-center gap-3 px-5 py-2 text-base font-semibold ${isActive ? 'bg-line' : 'hover:bg-tape'}`}
              >
                {Flag && <Flag className="w-5 h-[15px]" />}
                <span>{lang.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
