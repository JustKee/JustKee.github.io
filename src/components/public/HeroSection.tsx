import { ArrowDownRight, Download } from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import { isStaticMode } from '../../lib/api';
import type { CvFilesMap, Profile } from '../../types/portfolio';
import { SafeImage } from '../SafeImage';
import { ExportMenu } from './ExportMenu';
import { Reveal } from './Reveal';

interface HeroSectionProps {
  profile: Profile;
  cvFiles: CvFilesMap;
  hasProjects: boolean;
  isAlt: boolean;
  sectionDomId: string;
  isPreview?: boolean;
  onToast?: (type: 'success' | 'error', message: string) => void;
}

function splitNameForMarker(name: string): { lead: string; highlighted: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { lead: '', highlighted: name.trim() };
  const highlighted = parts.pop() || '';
  return { lead: parts.join(' '), highlighted };
}

export function HeroSection({
  profile,
  cvFiles,
  hasProjects,
  isAlt,
  sectionDomId,
  isPreview = false,
  onToast,
}: HeroSectionProps) {
  const { lang, pick, t } = useI18n();

  const scrollToProjects = () => {
    const el = document.getElementById(isPreview ? 'preview-projects' : 'projects');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const { lead, highlighted } = splitNameForMarker(profile.name);
  const headline = pick(profile.headline);
  const tagline = pick(profile.tagline);
  const availability = pick(profile.availability);
  const hasCv = Boolean(cvFiles?.en || cvFiles?.id);

  return (
    <section
      id={sectionDomId}
      className={`scroll-mt-16 ${isAlt ? 'bg-[var(--surface)]' : 'bg-[var(--bg)]'}`}
    >
      <div className="mx-auto max-w-6xl px-6 pt-14 pb-0 sm:pt-20 lg:pt-24">
        <Reveal>
          <div className="grid grid-cols-1 items-end gap-12 pb-14 lg:grid-cols-12 lg:gap-12 lg:pb-20">
            <div className="lg:col-span-8">
              <p className="section-kicker">{headline}</p>

              <h1 className="mt-5 font-display text-[clamp(3rem,7.2vw,6.2rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-[var(--text)]">
                {lead ? (
                  <>
                    {lead}{' '}
                    <span className="yellow-marker inline-block">{highlighted}</span>
                  </>
                ) : (
                  <span className="yellow-marker inline-block">{highlighted}</span>
                )}
              </h1>

              {tagline && (
                <p className="mt-8 max-w-xl text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
                  {tagline}
                </p>
              )}

              <div className="mt-10 flex flex-wrap items-center gap-3">
                {hasProjects && (
                  <button
                    type="button"
                    onClick={scrollToProjects}
                    className="group inline-flex min-h-[46px] shrink-0 items-center gap-2.5 whitespace-nowrap rounded-[2px] bg-[#FFD400] px-6 py-3 text-xs font-semibold tracking-wider uppercase text-[#0A0A0A] transition-opacity duration-150 hover:opacity-90"
                  >
                    <span>{t('hero.viewProjects')}</span>
                    <ArrowDownRight
                      className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:translate-y-0.5"
                      strokeWidth={2}
                    />
                  </button>
                )}

                {hasCv && (
                  <a
                    href={isStaticMode ? `${import.meta.env.BASE_URL}CV%20-%20Rizki%20Ramdani.pdf` : `/api/cv?lang=${lang}`}
                    download
                    className="inline-flex min-h-[46px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[2px] border border-[var(--border-strong)] px-5 py-3 text-xs font-semibold tracking-wider uppercase text-[var(--text)] transition-colors duration-150 hover:border-[#FFD400]"
                  >
                    <Download className="h-4 w-4" strokeWidth={1.75} />
                    <span>{t('hero.downloadCv')}</span>
                  </a>
                )}

                <ExportMenu onToast={onToast} />
              </div>
            </div>

            <div className="lg:col-span-4">
              <figure className="group border border-[var(--border)] bg-[var(--surface)]">
                <div className="aspect-[4/5] w-full overflow-hidden">
                  <SafeImage
                    src={profile.photo_url}
                    alt={profile.name}
                    fallbackLabel={profile.name}
                    loading="eager"
                    variant="portrait"
                    className="h-full w-full object-cover"
                    containerClassName="h-full w-full"
                  />
                </div>
                <figcaption className="flex items-center justify-between border-t border-[var(--border)] px-3 py-2 font-mono-index text-[11px] text-[var(--text-muted)]">
                  <span>FIG. 01</span>
                  <span className="truncate pl-2 uppercase">{profile.location || 'Studio'}</span>
                </figcaption>
              </figure>
            </div>
          </div>

          <div className="grid grid-cols-1 divide-y divide-[var(--border)] border-t border-[var(--border)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="py-6 sm:pr-6">
              <p className="font-mono-index text-xs tracking-widest uppercase text-[var(--text-muted)]">
                {t('hero.yearsExperience')}
              </p>
              <p className="mt-2 font-display text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
                {profile.years_experience || '3.82 / 4.0'}
              </p>
            </div>
            <div className="py-6 sm:px-6">
              <p className="font-mono-index text-xs tracking-widest uppercase text-[var(--text-muted)]">
                {t('hero.projectsShipped')}
              </p>
              <p className="mt-2 font-display text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
                {profile.projects_shipped || '6'}
              </p>
            </div>
            <div className="py-6 sm:pl-6">
              <p className="font-mono-index text-xs tracking-widest uppercase text-[var(--text-muted)]">
                {t('hero.availability')}
              </p>
              <p className="mt-2 text-sm leading-snug font-medium text-[var(--text)]">
                {availability}
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
