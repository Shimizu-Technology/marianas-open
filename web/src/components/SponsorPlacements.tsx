import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Play, X } from "lucide-react";
import type { Sponsor, SponsorPlacement } from "../services/api";
import { getSponsorLogo, resolveMediaUrl, normalizeExternalUrl } from "../utils/images";
import { sponsorVideo } from "../utils/sponsorVideo";
import { useTranslatedField } from "../hooks/useTranslatedField";

export function SponsorLogo({ sponsor, dark = true, className = "h-24 w-36 sm:w-40 rounded-md p-4" }: { sponsor: Sponsor; dark?: boolean; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const legacy = !sponsor.logo_url ? getSponsorLogo(sponsor.name) : null;
  const darkLogo = dark
    ? resolveMediaUrl(sponsor.logo_dark_url) || (legacy?.includes("-white.") ? legacy : null)
    : null;
  const logo = darkLogo || getSponsorLogo(sponsor.name, sponsor.logo_url);
  // A white-only logo needs a dark plate wherever it is shown.
  const plate = darkLogo ? "bg-ink" : legacy?.includes("-white.") ? "rounded bg-ink p-3" : "bg-white text-ink";
  return (
    <div className={`flex max-w-full items-center justify-center ${className} ${plate}`}>
      {logo && failed !== logo ? (
        <img src={logo} alt={sponsor.name} loading="lazy" onError={() => setFailed(logo)} className="h-full w-full object-contain" />
      ) : (
        <span className="break-words text-center font-bold">{sponsor.name}</span>
      )}
    </div>
  );
}

function PlacementCard({ placement, size = "official", small = false }: { placement: SponsorPlacement; size?: "presenting" | "secondary" | "official"; small?: boolean }) {
  const { t } = useTranslation();
  const { tf } = useTranslatedField();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [playing, setPlaying] = useState(false);
  const video = sponsorVideo(placement.video_url);
  const sponsor = placement.sponsor;
  // On an event page a presenting sponsor with nothing to say but its logo gets a plate the size of the logo.
  const plate = small && size === "presenting" && !placement.headline && !placement.blurb && !video;
  const presenting = size === "presenting" && !plate;
  useEffect(() => {
    if (playing) dialog.current?.showModal();
    else dialog.current?.close();
  }, [playing]);
  if (!sponsor) return null;
  const href = normalizeExternalUrl(placement.cta_url) || normalizeExternalUrl(sponsor.website_url);
  const close = () => {
    setPlaying(false);
    trigger.current?.focus();
  };
  const logo = <SponsorLogo sponsor={sponsor} dark={presenting || plate} className={plate ? "h-20 w-44 rounded px-4 py-2" : presenting ? "h-28 w-56 lg:h-36 lg:w-72" : size === "secondary" ? `${small ? "h-20" : "h-24"} [&>img]:w-auto [&>img]:max-w-44` : small ? "h-12 w-full max-w-28 lg:h-14" : "h-16 w-full max-w-36 lg:h-20"} />;
  return (
    <article className={presenting ? "on-ink flex flex-col gap-x-14 gap-y-5 rounded px-6 py-9 sm:flex-row sm:flex-wrap sm:items-center lg:flex-nowrap lg:px-14" : "flex w-full max-w-full flex-col items-center gap-3 text-center"}>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="flex min-h-11 max-w-full shrink-0 justify-center"
        >
          {logo}
        </a>
      ) : (
        logo
      )}
      {placement.headline && (
        <h3 className="max-w-xs break-words font-bold">{tf(placement, "headline")}</h3>
      )}
      {placement.blurb && (
        <p className={`break-words whitespace-pre-line ${presenting ? "max-w-xl text-lg text-mist" : "max-w-sm text-slate"}`}>{tf(placement, "blurb")}</p>
      )}
      {href && placement.placement_type === "featured_bar" && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="textlink"
        >
          {t("sponsorPlacements.learnMore")}
        </a>
      )}
      {video && (
        <button
          type="button"
          ref={trigger}
          onClick={() => setPlaying(true)}
          className="relative flex min-h-24 w-36 items-center sm:w-40 justify-center overflow-hidden rounded bg-ink p-3 text-white"
          aria-label={t("sponsorPlacements.watchVideo", { name: sponsor.name })}
        >
          {video.thumbnail && (
            <img src={video.thumbnail} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          )}
          <span className="relative flex items-center gap-2 rounded bg-black/80 px-3 py-2">
            <Play size={18} />
            {t("sponsorPlacements.video")}
          </span>
        </button>
      )}
      <dialog
        ref={dialog}
        onCancel={close}
        onClose={close}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        aria-label={t("sponsorPlacements.watchVideo", { name: sponsor.name })}
        className="m-auto w-[min(90vw,960px)] max-w-none rounded bg-ink p-4 text-white backdrop:bg-ink/85"
      >
        <button
          type="button"
          onClick={close}
          aria-label={t("sponsorPlacements.closeVideo")}
          className="mb-3 flex min-h-11 min-w-11 items-center justify-center"
        >
          <X />
        </button>
        {playing && video && (
          <iframe
            src={video.embed}
            title={t("sponsorPlacements.watchVideo", { name: sponsor.name })}
            allow="fullscreen; picture-in-picture"
            allowFullScreen
            className="aspect-video w-full border-0"
          />
        )}
      </dialog>
    </article>
  );
}

export function FeaturedSponsorBar({ placements }: { placements: SponsorPlacement[] }) {
  const { t } = useTranslation();
  const items = placements.filter((p) => p.placement_type === "featured_bar");
  if (!items.length) return null;
  return (
    <section aria-label={t("sponsorPlacements.featured")} className="on-tape py-10">
      <h2 className="mb-6 text-center text-lg font-bold">
        {t("sponsorPlacements.featured")}
      </h2>
      <div className="wrap flex flex-wrap justify-center gap-x-10 gap-y-6 [&>article]:w-auto">
        {items.map((p, i) => (
          <PlacementCard key={p.id ?? i} placement={p} size="secondary" />
        ))}
      </div>
    </section>
  );
}

export function SponsorTiers({ placements, event = false }: { placements: SponsorPlacement[]; event?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className={event ? "flex flex-wrap gap-x-16 gap-y-8" : "space-y-12"}>
      {(["presenting", "secondary", "official"] as const).map((tier) => {
        const items = placements.filter((p) =>
          event ? p.placement_type === "event" && p.display_tier === tier : p.placement_type === tier
        );
        if (!items.length) return null;
        return (
          <section key={tier} aria-label={t(`sponsorPlacements.${tier}`)} className={event && tier === "official" ? "w-full" : ""}>
            <h3 className={event ? "mb-3 font-bold" : "mb-5 text-lg font-bold"}>
              {t(`sponsorPlacements.${tier}`)}
            </h3>
            <div className={tier === "presenting" ? (event ? "flex flex-wrap items-center gap-4 [&>article]:w-auto" : "grid gap-3") : tier === "secondary" ? "flex flex-wrap items-center gap-x-12 gap-y-6 [&>article]:w-auto" : event ? "grid grid-cols-3 items-center gap-x-6 gap-y-5 sm:grid-cols-5 lg:grid-cols-8 lg:gap-x-8" : "grid grid-cols-3 items-center gap-x-6 gap-y-7 sm:grid-cols-4 lg:grid-cols-6 lg:gap-x-12 lg:gap-y-10"}>
              {items.map((p, i) => (
                <PlacementCard key={p.id ?? i} placement={p} size={tier} small={event} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function SponsorPlacementsError({ retry }: { retry: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="mb-8 space-y-3">
      <p>{t("sponsorPlacements.loadError")}</p>
      <button type="button" onClick={retry} className="btn btn-ink">
        {t("eventDetail.retry")}
      </button>
    </div>
  );
}
