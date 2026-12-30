import { Download, Menu, Moon, Sun, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { isStaticMode } from '../../lib/api';
import { useTheme } from '../../lib/theme';
import type { SectionConfig, SectionId } from '../../types/portfolio';
import { ExportMenu } from './ExportMenu';

interface NavbarProps {
  brandName: string;
  sections: SectionConfig[];
  activeSection: SectionId;
  hasCv: boolean;
  isPreview?: boolean;
  onToast?: (type: 'success' | 'error', message: string) => void;
}

export function Navbar({
  brandName,
  sections,
  activeSection,
  hasCv,
  isPreview = false,
  onToast,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const { lang, setLang, pick, t } = useI18n();

  const visibleIds = new Set(sections.filter((s) => s.visible).map((s) => s.id));
  const hasContact = visibleIds.has('contact');

  const navLinks = sections
    .filter((s) => s.visible && s.id !== 'hero' && s.id !== 'contact')
    .slice(0, 5);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleNavClick = (id: SectionId) => {
    setMenuOpen(false);
    const el = document.getElementById(isPreview ? `preview-${id}` : id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
        <a
          href={isPreview ? '#preview-hero' : '#hero'}
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('hero');
          }}
          className="font-display shrink-0 whitespace-nowrap text-base font-bold tracking-tight text-[var(--text)]"
        >
          {brandName}
        </a>

        <nav aria-label="Primary navigation" className="hidden items-center gap-6 lg:flex">
          {navLinks.map((section) => {
            const isActive = activeSection === section.id;
            const label = pick(section.label) || section.id;
            return (
              <a
                key={section.id}
                href={`#${isPreview ? `preview-${section.id}` : section.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(section.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`relative shrink-0 whitespace-nowrap py-1 text-xs font-medium tracking-wider uppercase transition-colors duration-150 ${
                  isActive
                    ? 'text-[var(--text)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                {label}
                {isActive && (
                  <motion.span
                    layoutId={isPreview ? 'preview-nav-indicator' : 'active-nav-indicator'}
                    transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                    className="absolute right-0 -bottom-[21px] left-0 h-[2px] bg-[#FFD400]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <div
            role="group"
            aria-label={t('nav.languageLabel')}
            className="inline-flex h-10 shrink-0 items-center overflow-hidden rounded-[2px] border border-[var(--border)] font-mono-index text-[11px] font-semibold tracking-wider"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              aria-pressed={lang === 'en'}
              className={`h-full px-2.5 transition-colors duration-150 ${
                lang === 'en'
                  ? 'bg-[#FFD400] text-[#0A0A0A]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              EN
            </button>
            <span aria-hidden="true" className="h-4 w-px bg-[var(--border)]" />
            <button
              type="button"
              onClick={() => setLang('id')}
              aria-pressed={lang === 'id'}
              className={`h-full px-2.5 transition-colors duration-150 ${
                lang === 'id'
                  ? 'bg-[#FFD400] text-[#0A0A0A]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              ID
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? t('nav.toggleThemeLight') : t('nav.toggleThemeDark')}
            title={theme === 'dark' ? t('nav.toggleThemeLight') : t('nav.toggleThemeDark')}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] border border-[var(--border)] text-[var(--text)] transition-colors duration-150 hover:border-[#FFD400]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>

          {hasContact ? (
            <a
              href={isPreview ? '#preview-contact' : '#contact'}
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('contact');
              }}
              className="hidden h-10 shrink-0 items-center whitespace-nowrap rounded-[2px] bg-[#FFD400] px-4 text-xs font-semibold tracking-wider uppercase text-[#0A0A0A] transition-opacity duration-150 hover:opacity-90 md:inline-flex"
            >
              {t('contact.defaultTitle')}
            </a>
          ) : hasCv ? (
            <a
              href={isStaticMode ? `${import.meta.env.BASE_URL}CV%20-%20Rizki%20Ramdani.pdf` : `/api/cv?lang=${lang}`}
              download
              className="hidden h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2px] bg-[#FFD400] px-4 text-xs font-semibold tracking-wider uppercase text-[#0A0A0A] transition-opacity duration-150 hover:opacity-90 md:inline-flex"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={2} />
              <span>{t('nav.downloadCv')}</span>
            </a>
          ) : null}

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[var(--border)] text-[var(--text)] transition-colors hover:border-[#FFD400] lg:hidden"
          >
            {menuOpen ? (
              <X className="h-5 w-5" strokeWidth={1.75} />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[var(--border)] bg-[var(--surface)] px-6 py-4 lg:hidden"
        >
          <div className="divide-y divide-[var(--border)]">
            {sections
              .filter((s) => s.visible && s.id !== 'hero')
              .map((section, idx) => {
                const isActive = activeSection === section.id;
                return (
                  <a
                    key={section.id}
                    href={`#${isPreview ? `preview-${section.id}` : section.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(section.id);
                    }}
                    className={`flex min-h-[46px] items-center justify-between py-2 text-sm font-medium ${
                      isActive ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="font-mono-index text-xs text-[var(--text-muted)]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{pick(section.label)}</span>
                    </span>
                    {isActive && (
                      <span className="h-2 w-2 bg-[#FFD400]" aria-hidden="true" />
                    )}
                  </a>
                );
              })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-4">
            <ExportMenu compact onToast={onToast} />
            {hasCv && (
              <a
                href={isStaticMode ? `${import.meta.env.BASE_URL}CV%20-%20Rizki%20Ramdani.pdf` : `/api/cv?lang=${lang}`}
                download
                onClick={() => setMenuOpen(false)}
                className="inline-flex h-10 items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] px-3 text-[11px] font-semibold tracking-wider uppercase text-[var(--text)] transition-colors hover:border-[#FFD400]"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{t('hero.downloadCv')}</span>
              </a>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
