import { Link } from 'react-router-dom';
import { Instagram, Facebook, Mail, Youtube, Phone } from 'lucide-react';
import { usePublicLinks } from '../hooks/usePublicLinks';
import { usePublicCopy } from '../hooks/usePublicCopy';
import { YOUTUBE_CHANNEL_URL } from '../lib/seo';
import { useOrg } from '../contexts/OrganizationContext';
import { resolveMediaUrl } from '../utils/images';

const LOGO_FALLBACK = '/images/logos/mo-logo-white.png';

export default function Footer() {
  const { t } = usePublicCopy();
  const publicLink = usePublicLinks();
  const org = useOrg();
  const logoSrc = resolveMediaUrl(org.logo_url) || LOGO_FALLBACK;
  const social = [
    { name: 'Instagram', href: org.instagram_url, icon: Instagram },
    { name: 'Facebook', href: org.facebook_url, icon: Facebook },
    { name: 'YouTube', href: publicLink('youtube_channel_url', YOUTUBE_CHANNEL_URL), icon: Youtube },
  ].filter(link => link.href);
  const pages = [
    { to: '/calendar', label: t('nav.calendar') },
    { to: '/events/past', label: t('nav.pastEvents') },
    { to: '/rankings', label: t('nav.rankings') },
    { to: '/competitors', label: t('nav.competitors') },
    { to: '/teams', label: t('nav.teams') },
    { to: '/about', label: t('nav.about') },
    { to: '/watch', label: t('nav.watch') },
    { to: '/rules', label: t('footer.rules') },
    { to: '/terms', label: t('footer.terms') },
  ];

  return (
    <footer className="on-ink">
      <div className="wrap grid gap-10 pt-14 pb-10 lg:grid-cols-[1.1fr_1.4fr_1fr] lg:gap-16 lg:pt-20">
        <div>
          <div className="flex items-center gap-4">
            <img src={logoSrc} alt="" width={64} height={64} loading="lazy" className="size-16 object-contain" />
            <span className="display text-2xl">{org.name}</span>
          </div>
          <p className="mt-4 max-w-sm text-mist">{t('footer.tagline')}</p>
        </div>

        <nav aria-label={org.name} className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:content-start">
          {pages.map(page => <Link key={page.to} to={page.to} className="flex min-h-11 items-center py-1 leading-tight font-semibold hover:underline">{page.label}</Link>)}
        </nav>

        <div>
          <h2 className="font-semibold text-mist">{t('footer.contact')}</h2>
          {org.contact_email && <a href={`mailto:${org.contact_email}`} className="flex min-h-11 items-center gap-2.5 font-semibold break-all hover:underline"><Mail size={19} className="shrink-0" aria-hidden="true" />{org.contact_email}</a>}
          {org.phone && <a href={`tel:${org.phone.replace(/[^\d+]/g, '')}`} className="flex min-h-11 items-center gap-2.5 font-semibold hover:underline"><Phone size={19} className="shrink-0" aria-hidden="true" />{org.phone}</a>}
          <h2 className="mt-5 font-semibold text-mist">{t('footer.followUs')}</h2>
          <div className="-ml-2.5 flex">
            {social.map(link => (
              <a key={link.name} href={link.href} target="_blank" rel="noopener noreferrer" aria-label={link.name} className="flex size-12 items-center justify-center hover:text-line">
                <link.icon size={24} aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>
      <div className="wrap flex flex-col gap-x-8 pb-8 text-[0.9375rem] text-mist sm:flex-row sm:flex-wrap sm:items-center">
        <p className="py-2 sm:mr-auto">&copy; {new Date().getFullYear()} {org.name}. {t('footer.rights')}</p>
        <a href="https://shimizu-technology.com" target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center hover:text-white hover:underline">{t('footer.builtBy')}</a>
        <Link to="/admin" className="flex min-h-11 items-center hover:text-white hover:underline">{t('nav.admin')}</Link>
      </div>
    </footer>
  );
}
