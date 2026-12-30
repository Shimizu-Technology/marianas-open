import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Menu, X, Search, ChevronDown } from 'lucide-react';
import LanguageSwitcher from './LanguageSwitcher';
import GlobalSearch from './GlobalSearch';
import { useOrg } from '../contexts/OrganizationContext';
import { useEvents } from '../hooks/useApi';
import { useTranslatedField } from '../hooks/useTranslatedField';
import { useSeasonReportStatus } from '../hooks/useSeasonReportStatus';
import { api } from '../services/api';
import { getCurrentMainEvent } from '../utils/events';
import { resolveMediaUrl } from '../utils/images';

const LOGO_FALLBACK = '/images/logos/mo-logo-white.png';

interface NavDropdown {
  label: string;
  children: { to: string; label: string }[];
}

type NavItem = { to: string; label: string; hidden?: boolean } | NavDropdown;

function isDropdown(item: NavItem): item is NavDropdown {
  return 'children' in item;
}

function DesktopDropdown({ item, pathname }: { item: NavDropdown; pathname: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const isActive = item.children.some(c => pathname === c.to);

  const enter = () => { clearTimeout(timeout.current); setOpen(true); };
  const leave = () => { timeout.current = setTimeout(() => setOpen(false), 150); };

  useEffect(() => () => clearTimeout(timeout.current), []);

  return (
    <div ref={ref} className="relative" onMouseEnter={enter} onMouseLeave={leave}>
      <button
        type="button"
        onClick={event => setOpen(shown => event.detail === 0 ? !shown : true) /* pointing already opened it, so a mouse click must not close it */}
        aria-expanded={open}
        onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}
        className={`nav-link ${isActive ? 'nav-link-current' : ''}`}
      >
        {item.label}
        <ChevronDown aria-hidden="true" className={`size-4 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute top-full left-0 z-50 pt-1">
          <div className="min-w-56 rounded-b bg-white py-2 text-ink shadow-[0_18px_40px_rgb(11_18_51/0.35)]">
            {item.children.map(child => (
              <Link
                key={child.to}
                to={child.to}
                onClick={() => setOpen(false)}
                aria-current={pathname === child.to ? 'page' : undefined}
                className="flex min-h-11 items-center px-5 py-2 text-base font-semibold whitespace-nowrap hover:bg-tape aria-[current=page]:bg-line"
              >
                {child.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Header() {
  const { t } = useTranslation();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const org = useOrg();
  const { events } = useEvents();
  const { tf } = useTranslatedField();
  const [impactVisible, setImpactVisible] = useState(false);
  const seasonReport = useSeasonReportStatus();
  const reportPath = seasonReport.latest ? `/reports/${seasonReport.latest.year}` : '/reports';

  useEffect(() => {
    api.getImpactStatus()
      .then(res => setImpactVisible(res.visible))
      .catch(() => setImpactVisible(false));
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setMobileOpen(false);
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  useLayoutEffect(() => {
    if (!mobileOpen) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setMobileOpen(false); menuButtonRef.current?.focus(); }
    };
    document.addEventListener('keydown', dismiss);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', dismiss);
    };
  }, [mobileOpen]);

  const logoSrc = resolveMediaUrl(org.logo_url) || LOGO_FALLBACK;
  const currentMainEvent = getCurrentMainEvent(events);
  const currentMainEventLabel = currentMainEvent
    ? tf(currentMainEvent, 'name') || currentMainEvent.name
    : null;
  const eventLinks = [
    ...(currentMainEventLabel ? [{ to: '/event', label: currentMainEventLabel }] : []),
    { to: '/calendar', label: t('nav.calendar') },
    { to: '/events/past', label: t('nav.pastEvents') },
  ];

  const navItems: NavItem[] = [
    {
      label: t('nav.events'),
      children: eventLinks,
    },
    { to: '/about', label: t('nav.about') },
    { to: '/rules', label: t('nav.rules') },
    {
      label: t('nav.athletes'),
      children: [
        { to: '/rankings', label: t('nav.rankings') },
        { to: '/competitors', label: t('nav.competitors') },
        { to: '/teams', label: t('nav.teams') },
      ],
    },
    { to: '/impact', label: t('nav.impact'), hidden: !impactVisible },
    { to: reportPath, label: t('nav.seasonReport'), hidden: !seasonReport.visible },
    { to: '/watch', label: t('nav.watch') },
  ];
  const isCurrent = (to: string) => location.pathname === to || (to.startsWith('/reports') && location.pathname.startsWith('/reports'));

  const mobileGroups = [
    {
      heading: null,
      links: [
        { to: '/', label: t('nav.home') },
        { to: '/about', label: t('nav.about') },
      ],
    },
    {
      heading: t('nav.events'),
      links: eventLinks,
    },
    {
      heading: t('nav.athletes'),
      links: [
        { to: '/rankings', label: t('nav.rankings') },
        { to: '/competitors', label: t('nav.competitors') },
        { to: '/teams', label: t('nav.teams') },
      ],
    },
    {
      heading: null,
      links: [
        { to: '/rules', label: t('nav.rules') },
        ...(impactVisible ? [{ to: '/impact', label: t('nav.impact') }] : []),
        ...(seasonReport.visible ? [{ to: reportPath, label: t('nav.seasonReport') }] : []),
        { to: '/watch', label: t('nav.watch') },
      ],
    },
  ];

  return (
    <>
      <header className="on-ink sticky top-0 z-50">
        <div className="wrap flex h-16 items-center justify-between gap-3 lg:h-[4.5rem]">
          <Link to="/" className="flex min-h-11 min-w-0 items-center gap-3">
            <img src={logoSrc} alt="" width={44} height={44} className="size-11 shrink-0 object-contain" />
            <span className="display line-clamp-2 max-w-[8.5em] text-[1.0625rem] lg:max-w-none lg:text-xl">{org.name}</span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {navItems.filter(item => isDropdown(item) || !item.hidden).map((item, i) =>
              isDropdown(item) ? (
                <DesktopDropdown key={i} item={item} pathname={location.pathname} />
              ) : (
                <Link key={item.to} to={item.to} aria-current={isCurrent(item.to) ? 'page' : undefined} className={`nav-link ${isCurrent(item.to) ? 'nav-link-current' : ''}`}>
                  {item.label}
                </Link>
              )
            )}
          </nav>

          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => { setMobileOpen(false); setSearchOpen(true); }}
              className="flex size-11 items-center justify-center rounded hover:bg-ink-3"
              aria-label={t('search.title')}
            >
              <Search className="size-[1.375rem]" aria-hidden="true" />
            </button>
            <LanguageSwitcher />
            <button
              type="button"
              ref={menuButtonRef}
              className="-mr-2 flex size-11 items-center justify-center lg:hidden"
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label={t('nav.toggleMenu', 'Toggle menu')}
            >
              {mobileOpen ? <X size={26} aria-hidden="true" /> : <Menu size={26} aria-hidden="true" />}
            </button>
          </div>
        </div>
        <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 top-16 z-50 lg:hidden" onClick={() => setMobileOpen(false)}>
          <div className="absolute inset-0 bg-ink/60" />
          <nav
            id="mobile-navigation"
            aria-label={t('nav.toggleMenu')}
            className="on-ink relative max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain pb-6"
            onClick={e => e.stopPropagation()}
          >
            {mobileGroups.map((group, gi) => (
              <div key={gi} className="wrap border-t border-ink-3 py-3">
                {group.heading && <p className="pt-1 text-[0.9375rem] font-semibold text-mist">{group.heading}</p>}
                <div className={group.heading ? '' : 'grid grid-cols-2 gap-x-4'}>
                  {group.links.map(link => (
                    <Link
                      key={link.to}
                      to={link.to}
                      onClick={() => setMobileOpen(false)}
                      aria-current={isCurrent(link.to) ? 'page' : undefined}
                      className={`flex min-h-12 items-center font-bold ${group.heading ? 'text-[1.375rem]' : 'text-lg'} aria-[current=page]:text-line`}
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </div>
      )}
    </>
  );
}
