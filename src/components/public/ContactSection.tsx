import { ArrowUpRight, Download, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { isStaticMode, publicApi } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { getLucideIcon } from '../../lib/icons';
import { isExternalUrl, safeUrl } from '../../lib/url';
import type { CvFilesMap, LocalizedText, Profile, SocialLink } from '../../types/portfolio';

interface ContactSectionProps {
  profile: Profile;
  socials: SocialLink[];
  cvFiles: CvFilesMap;
  sectionLabel: LocalizedText;
  isAlt: boolean;
  sectionDomId: string;
  sectionNumber: string;
  isPreview?: boolean;
}

export function ContactSection({
  profile,
  socials,
  cvFiles,
  sectionLabel,
  isAlt,
  sectionDomId,
  sectionNumber,
  isPreview = false,
}: ContactSectionProps) {
  const { lang, pick, t } = useI18n();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const kickerLabel = (pick(sectionLabel) || t('contact.defaultTitle')).toUpperCase();
  const availability = pick(profile.availability);
  const hasCv = Boolean(cvFiles?.en || cvFiles?.id);
  const activeCv = cvFiles?.[lang];
  const fallbackLang = lang === 'en' ? 'id' : 'en';
  const usingFallbackCv = hasCv && !activeCv && Boolean(cvFiles?.[fallbackLang]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isPreview) {
      setFeedback({
        type: 'success',
        message: 'Preview mode — messages submit from the live public page.',
      });
      return;
    }

    if (isStaticMode) {
      // No backend on GitHub Pages: hand the message to the visitor's
      // mail client, addressed to the profile email.
      const mailSubject = subject.trim() || `Portfolio contact from ${name.trim()}`;
      const mailBody = `${body.trim()}\n\n— ${name.trim()} (${email.trim()})`;
      window.location.href = `mailto:${profile.email}?subject=${encodeURIComponent(
        mailSubject
      )}&body=${encodeURIComponent(mailBody)}`;
      setFeedback({
        type: 'success',
        message:
          lang === 'id'
            ? 'Aplikasi email kamu akan terbuka untuk mengirim pesan ini.'
            : 'Your mail app should open to send this message.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await publicApi.submitContact({
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        body: body.trim(),
        website,
      });
      setFeedback({
        type: 'success',
        message: res.message || t('contact.success'),
      });
      setName('');
      setEmail('');
      setSubject('');
      setBody('');
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : t('contact.error'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'mt-2 block min-h-[44px] w-full rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder-[var(--text-muted)] transition-colors duration-150 focus:border-[#FFD400] focus:outline-none';

  return (
    <section
      id={sectionDomId}
      className={`scroll-mt-16 border-t border-[var(--border)] py-20 sm:py-28 ${
        isAlt ? 'bg-[var(--surface)]' : 'bg-[var(--bg)]'
      }`}
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <p className="section-kicker">
              {sectionNumber} / {kickerLabel}
            </p>
            <h2 className="mt-3 font-display text-3xl leading-[1.08] font-bold tracking-tight text-[var(--text)] sm:text-5xl">
              {t('contact.heading')}
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-[var(--text-muted)]">
              {t('contact.intro')}
            </p>

            {availability && (
              <p className="mt-4 font-mono-index text-xs text-[var(--text-muted)]">
                {availability}
              </p>
            )}

            {hasCv && (
              <div className="mt-6">
                <a
                  href={`/api/cv?lang=${lang}`}
                  download
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[2px] border border-[var(--border-strong)] px-5 py-2.5 text-xs font-semibold tracking-wider uppercase text-[var(--text)] transition-colors duration-150 hover:border-[#FFD400]"
                >
                  <Download className="h-4 w-4" strokeWidth={1.75} />
                  <span>{t('contact.downloadCv')}</span>
                  <span className="font-mono-index text-[10px] text-[var(--text-muted)]">
                    PDF · {(activeCv ? lang : fallbackLang).toUpperCase()}
                  </span>
                </a>
                {usingFallbackCv && (
                  <p className="mt-1.5 font-mono-index text-[10px] text-[var(--text-muted)]">
                    {t('contact.cvFallbackNote', { lang: fallbackLang.toUpperCase() })}
                  </p>
                )}
              </div>
            )}

            {socials.length > 0 && (
              <ul className="mt-10 divide-y divide-[var(--border)] border-y border-[var(--border)]">
                {socials.map((item) => {
                  const href = safeUrl(item.url);
                  if (!href) return null;
                  const Icon = getLucideIcon(item.icon);
                  const external = isExternalUrl(href);
                  return (
                    <li key={item.id}>
                      <a
                        href={href}
                        target={external ? '_blank' : undefined}
                        rel={external ? 'noopener noreferrer' : undefined}
                        className="group flex min-h-[48px] items-center justify-between gap-4 py-3 text-sm text-[var(--text)]"
                      >
                        <span className="flex items-center gap-3 font-medium">
                          <Icon
                            className="h-4 w-4 text-[var(--text-muted)]"
                            strokeWidth={1.6}
                          />
                          <span className="group-hover:underline group-hover:decoration-[#FFD400] group-hover:decoration-2 group-hover:underline-offset-4">
                            {item.platform}
                          </span>
                        </span>
                        <span className="flex items-center gap-1.5 truncate font-mono-index text-xs text-[var(--text-muted)]">
                          <span className="truncate">{item.label}</span>
                          <ArrowUpRight
                            className="h-3.5 w-3.5 shrink-0 text-[var(--text)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            strokeWidth={1.75}
                          />
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="rounded-[2px] border border-[var(--border)] bg-[var(--surface-elevated)] p-6 sm:p-8"
            >
              {/* Honeypot field for bot filtering. */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor={`${sectionDomId}-website`}>Website</label>
                <input
                  id={`${sectionDomId}-website`}
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={`${sectionDomId}-name`}
                    className="font-mono-index block text-[11px] tracking-widest uppercase text-[var(--text-muted)]"
                  >
                    {t('contact.formName')} *
                  </label>
                  <input
                    id={`${sectionDomId}-name`}
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('contact.formNamePlaceholder')}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${sectionDomId}-email`}
                    className="font-mono-index block text-[11px] tracking-widest uppercase text-[var(--text-muted)]"
                  >
                    {t('contact.formEmail')} *
                  </label>
                  <input
                    id={`${sectionDomId}-email`}
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('contact.formEmailPlaceholder')}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="mt-5">
                <label
                  htmlFor={`${sectionDomId}-subject`}
                  className="font-mono-index block text-[11px] tracking-widest uppercase text-[var(--text-muted)]"
                >
                  {t('contact.formSubject')}
                </label>
                <input
                  id={`${sectionDomId}-subject`}
                  type="text"
                  maxLength={160}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={t('contact.formSubjectPlaceholder')}
                  className={inputClass}
                />
              </div>

              <div className="mt-5">
                <label
                  htmlFor={`${sectionDomId}-body`}
                  className="font-mono-index block text-[11px] tracking-widest uppercase text-[var(--text-muted)]"
                >
                  {t('contact.formMessage')} *
                </label>
                <textarea
                  id={`${sectionDomId}-body`}
                  required
                  minLength={10}
                  maxLength={3000}
                  rows={5}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={t('contact.formMessagePlaceholder')}
                  className="mt-2 block w-full resize-y rounded-[2px] border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-sm leading-relaxed text-[var(--text)] placeholder-[var(--text-muted)] transition-colors duration-150 focus:border-[#FFD400] focus:outline-none"
                />
              </div>

              {feedback && (
                <div
                  role={feedback.type === 'error' ? 'alert' : 'status'}
                  className="mt-5 flex items-start gap-3 rounded-[2px] border border-[var(--border-strong)] bg-[#0A0A0A] px-4 py-3 text-sm text-[#FAFAFA]"
                >
                  <span className="mt-0.5 shrink-0 bg-[#FFD400] px-1.5 py-0.5 font-mono-index text-[10px] font-medium uppercase text-[#0A0A0A]">
                    {feedback.type === 'error' ? 'ERR' : 'SENT'}
                  </span>
                  <span>{feedback.message}</span>
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-end gap-4 border-t border-[var(--border)] pt-5">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[2px] bg-[#FFD400] px-6 py-2.5 text-xs font-semibold tracking-wider uppercase text-[#0A0A0A] transition-opacity duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>{submitting ? t('contact.sending') : t('contact.submit')}</span>
                  <Send className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
