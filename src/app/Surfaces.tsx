/**
 * The three drafts, each drawn as the surface a customer would read it on: the venue's
 * website banner, an Instagram post, a Google Business update. Mock surfaces, drawn here
 * with no third-party logos or images; the words in them are exactly the drafts.
 */
import type { ReactNode } from "react";
import { CHANNELS } from "../core/channels.js";
import type { ChannelKey, Drafts } from "../core/types.js";
import { GROUP } from "../harbour/group.js";
import { Dot } from "../ui/Chip";
import { delay } from "../ui/motion";
import { Skeleton } from "../ui/Skeleton";
import { STATUS_LABEL, STATUS_TONE, type Status } from "./status";

const HANDLE = "harbourandco";

export function StatusChip({ status }: { status: Status }) {
  const tone = STATUS_TONE[status];
  const text =
    tone === "ok"
      ? "text-ok"
      : tone === "crit"
        ? "text-crit"
        : tone === "warn"
          ? "text-warn"
          : tone === "accent"
            ? "text-accent-text"
            : "text-muted";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface-2 px-2 py-0.5 text-[11.5px] font-semibold ${text}`}
      data-status={status}
    >
      <Dot tone={tone} pulse={status === "checking" || status === "publishing"} />
      {STATUS_LABEL[status]}
    </span>
  );
}

function Frame({ k, status, index, children }: { k: ChannelKey; status: Status; index: number; children: ReactNode }) {
  const spec = CHANNELS.find((c) => c.key === k);
  return (
    <article
      className="surface avo-fade flex min-w-0 flex-col"
      style={delay(index * 90)}
      data-testid={`surface-${k}`}
      aria-label={spec?.label}
    >
      <header className="px-4 pt-3.5 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <h3 className="font-sans text-[13.5px] font-semibold tracking-normal">{spec?.label}</h3>
          <StatusChip status={status} />
        </div>
        <p className="mt-1 text-[12px] leading-[1.45] text-muted">{spec?.register}</p>
      </header>
      <div className="flex-1 px-3 pb-3">{children}</div>
    </article>
  );
}

/** The venue's own page, with the banner across the top. */
export function WebsiteSurface({ text, status, index = 0 }: { text: string; status: Status; index?: number }) {
  return (
    <Frame k="website" status={status} index={index}>
      <div className="mock-site overflow-hidden rounded-[10px]">
        <div className="mock-bar flex items-center gap-1.5 px-3 py-2">
          <span className="mock-light" />
          <span className="mock-light" />
          <span className="mock-light" />
          <span className="num ml-2 truncate rounded-md px-2 py-0.5 text-[11px] mock-url">harbourandco.example</span>
        </div>
        <div
          className="mock-banner flex items-center gap-2.5 px-4 py-2.5 text-[13.5px] font-medium"
          data-testid="draft-website"
        >
          <span className="size-1.5 shrink-0 rounded-full bg-white/85" />
          <span className="min-w-0">{text}</span>
        </div>
        <div className="px-4 pt-3 pb-4">
          <p className="mock-serif text-[22px] leading-tight">{GROUP.name}</p>
          <p className="mt-1 text-[12px] mock-muted">{GROUP.tagline}</p>
        </div>
      </div>
    </Frame>
  );
}

const HeartIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    aria-hidden="true"
  >
    <path d="M12 20s-7-4.4-9.2-8.6C1.4 8.6 3 5 6.4 5c2 0 3.3 1.2 3.9 2.3h3.4C14.3 6.2 15.6 5 17.6 5 21 5 22.6 8.6 21.2 11.4 19 15.6 12 20 12 20Z" />
  </svg>
);
const BubbleIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    aria-hidden="true"
  >
    <path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 1 1 20 12Z" />
  </svg>
);
const PlaneIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    aria-hidden="true"
  >
    <path d="M21 3 10 14M21 3l-7 18-4-7-7-4Z" />
  </svg>
);

/** A post in a feed: the venue's avatar and handle, a text card as the image, the caption. */
export function InstagramSurface({
  text,
  headline,
  status,
  index = 1,
}: {
  text: string;
  headline: string;
  status: Status;
  index?: number;
}) {
  return (
    <Frame k="meta" status={status} index={index}>
      <div className="mock-feed overflow-hidden rounded-[10px]">
        <div className="flex items-center gap-2.5 px-3 py-2.5">
          <span className="mock-avatar grid size-8 place-items-center rounded-full text-[11px] font-bold">H&amp;</span>
          <div className="min-w-0 leading-tight">
            <p className="text-[12.5px] font-semibold">{HANDLE}</p>
            <p className="text-[11px] mock-muted">Vancouver</p>
          </div>
        </div>
        <div className="mock-post grid aspect-[5/4] place-items-center px-6 text-center">
          <p className="mock-serif text-[clamp(17px,2.2vw,21px)] leading-snug">{headline}</p>
        </div>
        <div className="flex items-center gap-3.5 px-3 pt-2.5 mock-ink">
          <HeartIcon />
          <BubbleIcon />
          <PlaneIcon />
        </div>
        <p className="px-3 pt-1.5 pb-3 text-[13px] leading-[1.5] whitespace-pre-wrap" data-testid="draft-meta">
          <b className="font-semibold">{HANDLE}</b> {text}
        </p>
      </div>
    </Frame>
  );
}

const PinIcon = () => (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    aria-hidden="true"
  >
    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);

/** An update on the business profile, as it shows in search and maps. */
export function GoogleSurface({ text, status, index = 2 }: { text: string; status: Status; index?: number }) {
  return (
    <Frame k="google_business" status={status} index={index}>
      <div className="mock-profile overflow-hidden rounded-[10px] p-3.5">
        <div className="flex items-start gap-2.5">
          <span className="mock-avatar grid size-9 shrink-0 place-items-center rounded-[10px] text-[11px] font-bold">
            H&amp;
          </span>
          <div className="min-w-0 leading-tight">
            <p className="text-[14px] font-semibold">{GROUP.name}</p>
            <p className="mt-0.5 flex items-center gap-1 text-[11.5px] mock-muted">
              <PinIcon /> Cafe &middot; {GROUP.address}
            </p>
          </div>
        </div>
        <div className="mock-update mt-3 rounded-[10px] p-3">
          <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.08em] mock-muted">
            <span>Update</span>
            <span className="font-normal normal-case tracking-normal">just now</span>
          </p>
          <p className="mt-1.5 text-[13.5px] leading-[1.5]" data-testid="draft-google_business">
            {text}
          </p>
          <span className="mock-cta mt-3 inline-flex rounded-full px-3 py-1 text-[12px] font-semibold">Call</span>
        </div>
      </div>
    </Frame>
  );
}

/** All three, laid out: the banner across, the post and the update side by side. */
export function Surfaces({ drafts, status }: { drafts: Drafts; status: (k: ChannelKey) => Status }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
      <div className="md:col-span-2">
        <WebsiteSurface text={drafts.website} status={status("website")} />
      </div>
      <InstagramSurface text={drafts.meta} headline={drafts.website} status={status("meta")} />
      <GoogleSurface text={drafts.google_business} status={status("google_business")} />
    </div>
  );
}

/** The three surfaces while Avo writes: skeletons in the same shapes. */
export function SurfacesSkeleton() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2" aria-hidden="true">
      <div className="surface p-4 md:col-span-2">
        <div className="flex justify-between">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-4 w-16 rounded-full" />
        </div>
        <Skeleton className="mt-4 h-9 w-full rounded-[10px]" />
        <Skeleton className="mt-3 h-4 w-40" />
      </div>
      {[0, 1].map((i) => (
        <div key={i} className="surface p-4">
          <div className="flex justify-between">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-16 rounded-full" />
          </div>
          <div className="mt-4 flex items-center gap-2.5">
            <Skeleton className="size-8 rounded-full" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className={`mt-3 w-full rounded-[10px] ${i === 0 ? "h-32" : "h-20"}`} />
          <Skeleton className="mt-3 h-3 w-11/12" />
          <Skeleton className="mt-2 h-3 w-3/4" />
        </div>
      ))}
    </div>
  );
}
