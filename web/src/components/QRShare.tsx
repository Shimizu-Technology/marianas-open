import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, X } from 'lucide-react';

const languageNames: Record<string, string> = {
  en: 'English',
  ja: '日本語',
  ko: '한국어',
  tl: 'Filipino',
  zh: '简体中文',
  'zh-Hant': '繁體中文',
  pt: 'Português',
};

export default function QRShare() {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else if (dialog.current?.open) dialog.current.close();
  }, [open]);

  const currentUrl = typeof window !== 'undefined' ? window.location.href : 'https://marianasopen.com';
  const langName = languageNames[i18n.language] || i18n.language;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        type="button"
        className="share-button"
        title={t('share.qrTitle')}
        aria-label={t('share.qrTitle')}
      >
        <QrCode size={20} aria-hidden="true" />
      </button>

      <dialog ref={dialog} onClose={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) setOpen(false); }} aria-label={t('share.qrTitle')} className="site m-auto w-[min(92vw,24rem)] rounded p-6 text-center backdrop:bg-ink/80">
        {open && <>
          <div className="flex items-center justify-between gap-4 text-left">
            <h2 className="text-xl font-extrabold">{t('share.qrTitle')}</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label={t('search.close')} className="-mr-2 flex size-11 shrink-0 items-center justify-center"><X size={24} aria-hidden="true" /></button>
          </div>
          <QRCodeSVG value={currentUrl} size={240} bgColor="#ffffff" fgColor="#0b1233" level="M" className="mx-auto my-5 h-auto max-w-full" />
          <p>{t('share.scanToView', { language: langName })}</p>
          <p className="mt-2 text-[0.9375rem] break-all text-slate">{currentUrl}</p>
        </>}
      </dialog>
    </>
  );
}
