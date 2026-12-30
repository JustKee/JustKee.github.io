import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PortfolioData, SectionId } from '../../types/portfolio';
import { ToastContainer, type ToastItem } from '../Toast';
import { AboutSection } from './AboutSection';
import { CertificationsSection } from './CertificationsSection';
import { ContactSection } from './ContactSection';
import { ExperienceSection } from './ExperienceSection';
import { Footer } from './Footer';
import { HeroSection } from './HeroSection';
import { Navbar } from './Navbar';
import { ProjectsSection } from './ProjectsSection';
import { SkillsSection } from './SkillsSection';

interface PortfolioRendererProps {
  data: PortfolioData;
  isPreview?: boolean;
}

export function PortfolioRenderer({ data, isPreview = false }: PortfolioRendererProps) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextToastId = useRef(1);

  const pushToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = nextToastId.current++;
    setToasts((prev) => [...prev, { id, type, message }]);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const visibleSections = useMemo(
    () =>
      [...data.sections]
        .filter((s) => s.visible)
        .sort((a, b) => a.sort_order - b.sort_order),
    [data.sections]
  );

  const [activeSection, setActiveSection] = useState<SectionId>(
    visibleSections[0]?.id || 'hero'
  );

  useEffect(() => {
    if (isPreview) return;
    const ids = visibleSections.map((s) => s.id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    // Scroll-spy by position, not intersection ratio: tall sections
    // (experience, projects) never reach a meaningful ratio inside a
    // narrow observer band, so the indicator used to skip them.
    const updateActive = () => {
      const probe = window.scrollY + window.innerHeight * 0.35;
      let current = elements[0];
      for (const el of elements) {
        if (el.offsetTop <= probe) current = el;
      }
      // At the very bottom the last section wins even if it is short.
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 2) {
        current = elements[elements.length - 1];
      }
      setActiveSection(current.id as SectionId);
    };

    updateActive();
    window.addEventListener('scroll', updateActive, { passive: true });
    window.addEventListener('resize', updateActive);
    return () => {
      window.removeEventListener('scroll', updateActive);
      window.removeEventListener('resize', updateActive);
    };
  }, [visibleSections, isPreview]);

  const cvFiles = data.cv_files ?? { en: null, id: null };
  const hasCv = Boolean(cvFiles.en || cvFiles.id);
  const hasProjects = visibleSections.some((s) => s.id === 'projects') && data.projects.length > 0;

  let nonHeroCounter = 0;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <Navbar
        brandName={data.profile.name}
        sections={visibleSections}
        activeSection={activeSection}
        hasCv={hasCv}
        isPreview={isPreview}
        onToast={pushToast}
      />

      <main>
        {visibleSections.map((section, index) => {
          const isAlt = index % 2 === 1;
          const domId = isPreview ? `preview-${section.id}` : section.id;
          const sectionNumber =
            section.id === 'hero'
              ? '00'
              : String(++nonHeroCounter).padStart(2, '0');

          switch (section.id) {
            case 'hero':
              return (
                <HeroSection
                  key={section.id}
                  profile={data.profile}
                  cvFiles={cvFiles}
                  hasProjects={hasProjects}
                  isAlt={isAlt}
                  sectionDomId={domId}
                  isPreview={isPreview}
                  onToast={pushToast}
                />
              );
            case 'about':
              return (
                <AboutSection
                  key={section.id}
                  profile={data.profile}
                  sectionLabel={section.label}
                  isAlt={isAlt}
                  sectionDomId={domId}
                  sectionNumber={sectionNumber}
                />
              );
            case 'skills':
              return (
                <SkillsSection
                  key={section.id}
                  skills={data.skills}
                  sectionLabel={section.label}
                  isAlt={isAlt}
                  sectionDomId={domId}
                  sectionNumber={sectionNumber}
                />
              );
            case 'projects':
              return (
                <ProjectsSection
                  key={section.id}
                  projects={data.projects}
                  sectionLabel={section.label}
                  isAlt={isAlt}
                  sectionDomId={domId}
                  sectionNumber={sectionNumber}
                />
              );
            case 'experience':
              return (
                <ExperienceSection
                  key={section.id}
                  experiences={data.experiences}
                  sectionLabel={section.label}
                  isAlt={isAlt}
                  sectionDomId={domId}
                  sectionNumber={sectionNumber}
                />
              );
            case 'certifications':
              return (
                <CertificationsSection
                  key={section.id}
                  certifications={data.certifications}
                  sectionLabel={section.label}
                  isAlt={isAlt}
                  sectionDomId={domId}
                  sectionNumber={sectionNumber}
                />
              );
            case 'contact':
              return (
                <ContactSection
                  key={section.id}
                  profile={data.profile}
                  socials={data.social_links}
                  cvFiles={cvFiles}
                  sectionLabel={section.label}
                  isAlt={isAlt}
                  sectionDomId={domId}
                  sectionNumber={sectionNumber}
                  isPreview={isPreview}
                />
              );
            default:
              return null;
          }
        })}
      </main>

      <Footer
        brandName={data.profile.name}
        sections={visibleSections}
        lastPublishedAt={data.last_published_at}
        isPreview={isPreview}
      />

      {!isPreview && <ToastContainer toasts={toasts} onDismiss={dismissToast} />}
    </div>
  );
}
