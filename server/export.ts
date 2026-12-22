import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import PptxGenJS from 'pptxgenjs';
import { config } from './config.ts';
import { pickLocalized, type Lang, type LocalizedText } from './i18n.ts';

export interface ExportPortfolioSnapshot {
  profile: {
    name: string;
    headline: LocalizedText;
    tagline: LocalizedText;
    bio: LocalizedText;
    secondary_bio: LocalizedText;
    location: string;
    email: string;
    availability: LocalizedText;
    years_experience: string;
    projects_shipped: string;
    photo_url: string;
  };
  sections: Array<{ id: string; label: LocalizedText; visible: boolean; sort_order: number }>;
  skills: Array<{ name: string; category: LocalizedText; level: LocalizedText }>;
  projects: Array<{
    title: LocalizedText;
    summary: LocalizedText;
    description: LocalizedText;
    category: LocalizedText;
    tech_tags: string[];
    thumbnail_url: string;
    live_url: string;
    repo_url: string;
    year: string;
  }>;
  experiences: Array<{
    type: 'experience' | 'education';
    role: LocalizedText;
    organization: string;
    location: string;
    start_date: string;
    end_date: LocalizedText;
    description: LocalizedText;
  }>;
  certifications: Array<{
    title: LocalizedText;
    issuer: string;
    issue_date: string;
    credential_id: string;
    credential_url: string;
    notes: LocalizedText;
  }>;
  social_links: Array<{ platform: string; label: string; url: string }>;
}

const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    portfolio: 'PORTFOLIO',
    about: 'ABOUT',
    skills: 'SKILLS & STACK',
    projects: 'SELECTED PROJECTS',
    experience: 'EXPERIENCE & EDUCATION',
    workHistory: 'WORK HISTORY',
    education: 'EDUCATION',
    certifications: 'CERTIFICATIONS',
    contact: 'CONTACT',
    yearsExp: 'YEARS EXPERIENCE',
    shipped: 'PROJECTS SHIPPED',
    location: 'LOCATION',
    liveSite: 'Live site',
    repository: 'Source repo',
    verify: 'Verify credential',
    page: 'Page',
    of: 'of',
    generated: 'Generated',
    direct: 'Direct Email',
  },
  id: {
    portfolio: 'PORTOFOLIO',
    about: 'TENTANG',
    skills: 'KEAHLIAN & PERANGKAT',
    projects: 'PROYEK TERPILIH',
    experience: 'PENGALAMAN & PENDIDIKAN',
    workHistory: 'RIWAYAT KERJA',
    education: 'PENDIDIKAN',
    certifications: 'SERTIFIKASI',
    contact: 'KONTAK',
    yearsExp: 'TAHUN PENGALAMAN',
    shipped: 'PROYEK DIRILIS',
    location: 'LOKASI',
    liveSite: 'Situs langsung',
    repository: 'Repositori kode',
    verify: 'Verifikasi kredensial',
    page: 'Halaman',
    of: 'dari',
    generated: 'Dibuat',
    direct: 'Email Langsung',
  },
};

const BLACK = '#0A0A0A';
const INK = '#141414';
const WHITE = '#FAFAFA';
const GRAY = '#525252';
const RULE = '#D4D4D4';
const YELLOW = '#FFD400';

/**
 * Resolves a local portfolio image URL (/uploads/... or /src/assets/...)
 * to a verified absolute filesystem path for PDF/PPTX embedding.
 */
function resolveLocalImagePath(urlPath: string, allowWebp = false): string | null {
  if (!urlPath) return null;
  let resolved: string | null = null;
  let baseDir: string | null = null;

  if (urlPath.startsWith('/uploads/')) {
    const base = path.basename(urlPath);
    baseDir = config.uploadsDir;
    resolved = path.resolve(baseDir, base);
  } else if (urlPath.startsWith('/src/assets/images/')) {
    const base = path.basename(urlPath);
    baseDir = path.resolve(config.rootDir, 'src', 'assets', 'images');
    resolved = path.resolve(baseDir, base);
  }

  if (!resolved || !baseDir || !resolved.startsWith(baseDir + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;

  const ext = path.extname(resolved).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg' || ext === '.png') return resolved;
  if (allowWebp && ext === '.webp') return resolved;
  return null;
}

export function sanitizeFileSlug(name: string): string {
  return (name || 'Portfolio')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'Portfolio';
}

function getCachePath(format: 'pdf' | 'pptx', lang: Lang): string {
  fs.mkdirSync(config.exportCacheDir, { recursive: true });
  const filename = `portfolio-v3-${lang}.${format}`;
  const target = path.resolve(config.exportCacheDir, filename);
  if (!target.startsWith(config.exportCacheDir + path.sep)) {
    throw new Error('Invalid cache path.');
  }
  return target;
}

function isSafeHttpOrMailto(url?: string): boolean {
  return Boolean(url && /^(https?:\/\/|mailto:)/i.test(url.trim()));
}

/**
 * Slides have fixed-size text boxes and pptxgenjs does not shrink or clip
 * overflowing text, so long CMS copy must be shortened before it is placed.
 * Truncates at a word boundary and marks the cut with an ellipsis.
 */
function truncateText(text: string, maxChars: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxChars * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/** First paragraph only — case studies are multi-paragraph, slides are not. */
function firstParagraph(text: string): string {
  return (text || '').split(/\n\s*\n/)[0] || '';
}

export async function getOrBuildPortfolioPdf(
  snapshot: ExportPortfolioSnapshot,
  lang: Lang
): Promise<Buffer> {
  const cachePath = getCachePath('pdf', lang);
  if (fs.existsSync(cachePath)) {
    return fs.readFileSync(cachePath);
  }

  const buffer = await buildPdfBuffer(snapshot, lang);
  fs.writeFileSync(cachePath, buffer);
  return buffer;
}

function buildPdfBuffer(snapshot: ExportPortfolioSnapshot, lang: Lang): Promise<Buffer> {
  const t = LABELS[lang];
  const locale = lang === 'id' ? 'id-ID' : 'en-US';
  const dateStr = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 58, bottom: 54, left: 48, right: 48 },
      bufferPages: true,
      info: {
        Title: `${snapshot.profile.name} — ${t.portfolio} (${lang.toUpperCase()})`,
        Author: snapshot.profile.name,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const contentWidth = pageWidth - 96;
    const left = 48;
    const bottomLimit = doc.page.height - 66;

    const ensureSpace = (needed: number) => {
      if (doc.y + needed > bottomLimit) {
        doc.addPage();
      }
    };

    const drawSectionHeader = (num: string, kicker: string, title: string) => {
      ensureSpace(74);
      doc.moveDown(0.5);
      doc.rect(left, doc.y, 26, 3).fill(YELLOW);
      doc.moveDown(0.5);
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor(GRAY)
        .text(`${num} / ${kicker}`, left, doc.y, { characterSpacing: 1.5 });
      doc
        .font('Helvetica-Bold')
        .fontSize(20)
        .fillColor(BLACK)
        .text(title, left, doc.y + 3);
      const lineY = doc.y + 6;
      doc.moveTo(left, lineY).lineTo(left + contentWidth, lineY).lineWidth(0.75).strokeColor(BLACK).stroke();
      doc.y = lineY + 14;
    };

    const visibleSections = [...snapshot.sections]
      .filter((s) => s.visible)
      .sort((a, b) => a.sort_order - b.sort_order);

    let counter = 0;

    for (const section of visibleSections) {
      if (section.id === 'hero') {
        const startY = doc.y + 6;
        const portraitPath = resolveLocalImagePath(snapshot.profile.photo_url);
        const textColWidth = portraitPath ? contentWidth - 140 : contentWidth;

        // Top yellow accent bar
        doc.rect(left, startY, 56, 6).fill(YELLOW);

        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor(GRAY)
          .text(pickLocalized(snapshot.profile.headline, lang).toUpperCase(), left, startY + 18, {
            width: textColWidth,
            characterSpacing: 1.2,
          });

        doc
          .font('Helvetica-Bold')
          .fontSize(34)
          .fillColor(BLACK)
          .text(snapshot.profile.name, left, doc.y + 6, { width: textColWidth });

        const tagline = pickLocalized(snapshot.profile.tagline, lang);
        if (tagline) {
          doc
            .font('Helvetica')
            .fontSize(11.5)
            .fillColor(GRAY)
            .text(tagline, left, doc.y + 8, { width: textColWidth, lineGap: 3 });
        }

        const textEndY = doc.y;

        if (portraitPath) {
          try {
            const imgX = left + contentWidth - 116;
            const imgY = startY;
            doc.rect(imgX - 1, imgY - 1, 118, 142).lineWidth(0.75).strokeColor(BLACK).stroke();
            doc.image(portraitPath, imgX, imgY, { fit: [116, 140], align: 'center', valign: 'center' });
          } catch {
            // Skip image on decode failure
          }
        }

        const stripY = Math.max(textEndY + 20, portraitPath ? startY + 158 : textEndY + 20);
        doc.moveTo(left, stripY).lineTo(left + contentWidth, stripY).lineWidth(0.75).strokeColor(RULE).stroke();

        const colW = contentWidth / 3;
        const drawMetric = (col: number, label: string, value: string) => {
          const x = left + col * colW;
          doc
            .font('Helvetica-Bold')
            .fontSize(7.5)
            .fillColor(GRAY)
            .text(label, x, stripY + 10, { width: colW - 8, characterSpacing: 1 });
          doc
            .font('Helvetica-Bold')
            .fontSize(13)
            .fillColor(BLACK)
            .text(value, x, stripY + 22, { width: colW - 8 });
        };

        drawMetric(0, t.yearsExp, snapshot.profile.years_experience || '9+');
        drawMetric(1, t.shipped, snapshot.profile.projects_shipped || '42');
        drawMetric(2, t.location, snapshot.profile.location || '—');

        const afterStrip = stripY + 50;
        doc.moveTo(left, afterStrip).lineTo(left + contentWidth, afterStrip).lineWidth(0.75).strokeColor(RULE).stroke();
        doc.y = afterStrip + 18;
      }

      if (section.id === 'about') {
        const num = String(++counter).padStart(2, '0');
        drawSectionHeader(num, t.about, pickLocalized(section.label, lang));
        const bio = pickLocalized(snapshot.profile.bio, lang);
        const bio2 = pickLocalized(snapshot.profile.secondary_bio, lang);
        if (bio) {
          doc
            .font('Helvetica')
            .fontSize(11)
            .fillColor(BLACK)
            .text(bio, left, doc.y, { width: contentWidth, lineGap: 4 });
        }
        if (bio2) {
          doc.moveDown(0.7);
          doc
            .font('Helvetica')
            .fontSize(10)
            .fillColor(GRAY)
            .text(bio2, left, doc.y, { width: contentWidth, lineGap: 3.5 });
        }
        doc.moveDown(1.2);
      }

      if (section.id === 'skills' && snapshot.skills.length > 0) {
        const num = String(++counter).padStart(2, '0');
        drawSectionHeader(num, t.skills, pickLocalized(section.label, lang));

        const grouped = new Map<string, Array<{ name: string; level: string }>>();
        for (const sk of snapshot.skills) {
          const cat = pickLocalized(sk.category, lang) || 'General';
          if (!grouped.has(cat)) grouped.set(cat, []);
          grouped.get(cat)!.push({ name: sk.name, level: pickLocalized(sk.level, lang) });
        }

        const entries = Array.from(grouped.entries());
        const colW = (contentWidth - 20) / 2;
        for (let i = 0; i < entries.length; i += 2) {
          const leftGroup = entries[i];
          const rightGroup = entries[i + 1];
          const rowHeight =
            Math.max(leftGroup[1].length, rightGroup ? rightGroup[1].length : 0) * 16 + 30;
          ensureSpace(rowHeight);
          const rowY = doc.y;

          const renderGroup = (x: number, cat: string, items: Array<{ name: string; level: string }>) => {
            doc.font('Helvetica-Bold').fontSize(10).fillColor(BLACK).text(cat, x, rowY, { width: colW });
            doc.moveTo(x, rowY + 14).lineTo(x + colW, rowY + 14).lineWidth(0.5).strokeColor(RULE).stroke();
            let iy = rowY + 20;
            for (const item of items) {
              doc.font('Helvetica').fontSize(9.5).fillColor(BLACK).text(item.name, x, iy, { width: colW - 70, height: 14, ellipsis: true });
              if (item.level) {
                doc
                  .font('Helvetica')
                  .fontSize(8.5)
                  .fillColor(GRAY)
                  .text(item.level.toUpperCase(), x + colW - 68, iy + 0.5, { width: 68, align: 'right' });
              }
              iy += 16;
            }
          };

          renderGroup(left, leftGroup[0], leftGroup[1]);
          if (rightGroup) {
            renderGroup(left + colW + 20, rightGroup[0], rightGroup[1]);
          }
          doc.y = rowY + rowHeight + 8;
        }
        doc.moveDown(0.6);
      }

      if (section.id === 'projects' && snapshot.projects.length > 0) {
        const num = String(++counter).padStart(2, '0');
        drawSectionHeader(num, t.projects, pickLocalized(section.label, lang));

        snapshot.projects.forEach((project, idx) => {
          ensureSpace(128);
          const startY = doc.y;
          const imgPath = resolveLocalImagePath(project.thumbnail_url);
          const textX = imgPath ? left + 124 : left;
          const textW = imgPath ? contentWidth - 124 : contentWidth;

          if (imgPath) {
            try {
              doc.rect(left, startY, 110, 82).lineWidth(0.5).strokeColor(RULE).stroke();
              doc.image(imgPath, left, startY, { fit: [110, 82], align: 'center', valign: 'center' });
            } catch {
              // Ignore image decode errors
            }
          }

          doc
            .font('Helvetica-Bold')
            .fontSize(8)
            .fillColor(GRAY)
            .text(
              `${String(idx + 1).padStart(2, '0')} / ${pickLocalized(project.category, lang).toUpperCase()} · ${project.year}`,
              textX,
              startY,
              { width: textW }
            );

          doc
            .font('Helvetica-Bold')
            .fontSize(13)
            .fillColor(BLACK)
            .text(pickLocalized(project.title, lang), textX, doc.y + 2, { width: textW });

          const summary = pickLocalized(project.summary, lang);
          const desc = pickLocalized(project.description, lang);
          doc
            .font('Helvetica')
            .fontSize(9.5)
            .fillColor(BLACK)
            .text(summary, textX, doc.y + 3, { width: textW, lineGap: 2 });

          if (desc) {
            doc
              .font('Helvetica')
              .fontSize(8.8)
              .fillColor(GRAY)
              .text(desc, textX, doc.y + 3, { width: textW, lineGap: 2 });
          }

          if (project.tech_tags.length > 0) {
            doc
              .font('Helvetica-Bold')
              .fontSize(8)
              .fillColor(GRAY)
              .text(project.tech_tags.join('  ·  '), textX, doc.y + 5, { width: textW });
          }

          const linkY = doc.y + 5;
          let lx = textX;
          if (isSafeHttpOrMailto(project.live_url)) {
            const label = `${t.liveSite} ↗`;
            doc.font('Helvetica-Bold').fontSize(8.5).fillColor(BLACK).text(label, lx, linkY, {
              link: project.live_url,
              underline: true,
            });
            lx += doc.widthOfString(label) + 18;
          }
          if (isSafeHttpOrMailto(project.repo_url)) {
            const label = `${t.repository} ↗`;
            doc.font('Helvetica').fontSize(8.5).fillColor(GRAY).text(label, lx, linkY, {
              link: project.repo_url,
              underline: true,
            });
          }

          const endY = Math.max(doc.y + 12, imgPath ? startY + 94 : doc.y + 12);
          doc.moveTo(left, endY).lineTo(left + contentWidth, endY).lineWidth(0.5).strokeColor(RULE).stroke();
          doc.y = endY + 12;
        });
      }

      if (section.id === 'experience' && snapshot.experiences.length > 0) {
        const num = String(++counter).padStart(2, '0');
        drawSectionHeader(num, t.experience, pickLocalized(section.label, lang));

        const work = snapshot.experiences.filter((e) => e.type === 'experience');
        const edu = snapshot.experiences.filter((e) => e.type === 'education');

        const renderGroup = (heading: string, list: typeof work) => {
          if (list.length === 0) return;
          ensureSpace(45);
          doc
            .font('Helvetica-Bold')
            .fontSize(8.5)
            .fillColor(BLACK)
            .text(heading, left, doc.y, { characterSpacing: 1.2 });
          doc.moveDown(0.5);

          for (const item of list) {
            ensureSpace(64);
            const y = doc.y;
            const dateRange = `${item.start_date} — ${pickLocalized(item.end_date, lang)}`;
            doc.font('Helvetica').fontSize(8.5).fillColor(GRAY).text(dateRange, left, y, { width: 112 });
            if (item.location) {
              doc.font('Helvetica').fontSize(7.8).fillColor(GRAY).text(item.location, left, doc.y + 1, { width: 112 });
            }

            doc
              .font('Helvetica-Bold')
              .fontSize(11)
              .fillColor(BLACK)
              .text(pickLocalized(item.role, lang), left + 120, y, { width: contentWidth - 120 });
            doc
              .font('Helvetica-Bold')
              .fontSize(9)
              .fillColor(GRAY)
              .text(item.organization, left + 120, doc.y + 1, { width: contentWidth - 120 });
            const desc = pickLocalized(item.description, lang);
            if (desc) {
              doc
                .font('Helvetica')
                .fontSize(9)
                .fillColor(GRAY)
                .text(desc, left + 120, doc.y + 3, { width: contentWidth - 120, lineGap: 2 });
            }
            const nextY = doc.y + 10;
            doc.moveTo(left, nextY).lineTo(left + contentWidth, nextY).lineWidth(0.4).strokeColor(RULE).stroke();
            doc.y = nextY + 9;
          }
          doc.moveDown(0.5);
        };

        renderGroup(t.workHistory, work);
        renderGroup(t.education, edu);
      }

      if (section.id === 'certifications' && snapshot.certifications.length > 0) {
        const num = String(++counter).padStart(2, '0');
        drawSectionHeader(num, t.certifications, pickLocalized(section.label, lang));

        for (const cert of snapshot.certifications) {
          ensureSpace(48);
          const y = doc.y;
          doc
            .font('Helvetica-Bold')
            .fontSize(10.5)
            .fillColor(BLACK)
            .text(pickLocalized(cert.title, lang), left, y, { width: contentWidth - 90 });
          doc
            .font('Helvetica')
            .fontSize(8.5)
            .fillColor(GRAY)
            .text(cert.issue_date, left + contentWidth - 85, y + 1, { width: 85, align: 'right' });

          doc
            .font('Helvetica')
            .fontSize(8.8)
            .fillColor(GRAY)
            .text(
              cert.issuer,
              left,
              doc.y + 1
            );

          const notes = pickLocalized(cert.notes, lang);
          if (notes) {
            doc.font('Helvetica').fontSize(8.5).fillColor(GRAY).text(notes, left, doc.y + 2, {
              width: contentWidth,
            });
          }

          if (isSafeHttpOrMailto(cert.credential_url)) {
            doc.font('Helvetica-Bold').fontSize(8).fillColor(BLACK).text(`${t.verify} ↗`, left, doc.y + 2, {
              link: cert.credential_url,
              underline: true,
            });
          }

          const ny = doc.y + 8;
          doc.moveTo(left, ny).lineTo(left + contentWidth, ny).lineWidth(0.4).strokeColor(RULE).stroke();
          doc.y = ny + 8;
        }
        doc.moveDown(0.6);
      }

      if (section.id === 'contact') {
        const num = String(++counter).padStart(2, '0');
        drawSectionHeader(num, t.contact, pickLocalized(section.label, lang));
        const avail = pickLocalized(snapshot.profile.availability, lang);
        if (avail) {
          doc.font('Helvetica').fontSize(10).fillColor(GRAY).text(avail, left, doc.y);
          doc.moveDown(0.5);
        }
        if (snapshot.profile.email) {
          doc
            .font('Helvetica-Bold')
            .fontSize(10)
            .fillColor(BLACK)
            .text(`${t.direct}: ${snapshot.profile.email}`, left, doc.y, {
              link: `mailto:${snapshot.profile.email}`,
              underline: true,
            });
          doc.moveDown(0.4);
        }
        for (const s of snapshot.social_links) {
          ensureSpace(18);
          doc
            .font('Helvetica-Bold')
            .fontSize(9)
            .fillColor(BLACK)
            .text(`${s.platform}: `, left, doc.y, { continued: true });
          doc.font('Helvetica').fontSize(9).fillColor(GRAY).text(s.label, {
            link: isSafeHttpOrMailto(s.url) ? s.url : undefined,
            underline: isSafeHttpOrMailto(s.url),
          });
        }
      }
    }

    // Stamp consistent editorial header & footer on every buffered page.
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      // Header/footer sit outside the content margins; without this,
      // PDFKit treats footer text below the bottom margin as overflow
      // and appends a blank page for every stamped page.
      doc.page.margins.top = 0;
      doc.page.margins.bottom = 0;
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor(GRAY)
        .text(snapshot.profile.name.toUpperCase(), left, 24, { characterSpacing: 1.2, lineBreak: false });
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor(GRAY)
        .text(`${t.portfolio} · ${lang.toUpperCase()}`, left, 24, {
          width: contentWidth,
          align: 'right',
          characterSpacing: 1,
          lineBreak: false,
        });
      doc.moveTo(left, 38).lineTo(left + contentWidth, 38).lineWidth(0.5).strokeColor(RULE).stroke();

      const footerY = doc.page.height - 34;
      doc.moveTo(left, footerY - 8).lineTo(left + contentWidth, footerY - 8).lineWidth(0.5).strokeColor(RULE).stroke();
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor(GRAY)
        .text(`${t.generated}: ${dateStr}`, left, footerY, { lineBreak: false });
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor(BLACK)
        .text(`${t.page} ${i + 1} ${t.of} ${range.count}`, left, footerY, {
          width: contentWidth,
          align: 'right',
          lineBreak: false,
        });
    }

    doc.end();
  });
}

export async function getOrBuildPortfolioPptx(
  snapshot: ExportPortfolioSnapshot,
  lang: Lang
): Promise<Buffer> {
  const cachePath = getCachePath('pptx', lang);
  if (fs.existsSync(cachePath)) {
    return fs.readFileSync(cachePath);
  }

  const buffer = await buildPptxBuffer(snapshot, lang);
  fs.writeFileSync(cachePath, buffer);
  return buffer;
}

async function buildPptxBuffer(
  snapshot: ExportPortfolioSnapshot,
  lang: Lang
): Promise<Buffer> {
  const t = LABELS[lang];
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9'; // 10 x 5.625 in
  pptx.author = snapshot.profile.name;
  pptx.title = `${snapshot.profile.name} — ${t.portfolio} (${lang.toUpperCase()})`;

  const visibleSections = [...snapshot.sections]
    .filter((s) => s.visible)
    .sort((a, b) => a.sort_order - b.sort_order);

  const addSlideChrome = (slide: PptxGenJS.Slide, dark: boolean, kicker: string) => {
    slide.background = { color: dark ? BLACK : WHITE };
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.6,
      y: 0.42,
      w: 0.45,
      h: 0.06,
      fill: { color: YELLOW },
      line: { color: YELLOW, width: 0 },
    });
    slide.addText(kicker, {
      x: 1.15,
      y: 0.32,
      w: 6.5,
      h: 0.28,
      fontFace: 'Arial',
      fontSize: 9,
      bold: true,
      color: dark ? '8A8A8A' : '525252',
      charSpacing: 2,
    });
    slide.addText(snapshot.profile.name.toUpperCase(), {
      x: 7.4,
      y: 0.32,
      w: 2.0,
      h: 0.28,
      align: 'right',
      fontFace: 'Arial',
      fontSize: 8.5,
      bold: true,
      color: dark ? '8A8A8A' : '525252',
      charSpacing: 1.5,
    });
    slide.addShape(pptx.ShapeType.line, {
      x: 0.6,
      y: 0.68,
      w: 8.8,
      h: 0,
      line: { color: dark ? '2A2A2A' : 'D4D4D4', width: 0.75 },
    });
    slide.addShape(pptx.ShapeType.line, {
      x: 0.6,
      y: 5.2,
      w: 8.8,
      h: 0,
      line: { color: dark ? '2A2A2A' : 'D4D4D4', width: 0.5 },
    });
    slide.addText(`${t.portfolio} · ${lang.toUpperCase()}`, {
      x: 0.6,
      y: 5.26,
      w: 4,
      h: 0.24,
      fontFace: 'Arial',
      fontSize: 8,
      color: dark ? '8A8A8A' : '525252',
    });
  };

  let counter = 0;

  for (const section of visibleSections) {
    if (section.id === 'hero') {
      const slide = pptx.addSlide();
      slide.background = { color: BLACK };

      slide.addShape(pptx.ShapeType.rect, {
        x: 0.6,
        y: 0.9,
        w: 0.9,
        h: 0.1,
        fill: { color: YELLOW },
        line: { color: YELLOW, width: 0 },
      });

      slide.addText(truncateText(pickLocalized(snapshot.profile.headline, lang), 92).toUpperCase(), {
        x: 0.6,
        y: 1.2,
        w: 5.9,
        h: 0.35,
        fontFace: 'Arial',
        fontSize: 10.5,
        bold: true,
        color: '8A8A8A',
        charSpacing: 2,
      });

      slide.addText(snapshot.profile.name, {
        x: 0.6,
        y: 1.6,
        w: 5.9,
        h: 1.35,
        fontFace: 'Arial',
        fontSize: 44,
        bold: true,
        color: WHITE,
        valign: 'top',
      });

      const tagline = pickLocalized(snapshot.profile.tagline, lang);
      if (tagline) {
        slide.addText(truncateText(tagline, 180), {
          x: 0.6,
          y: 3.1,
          w: 5.7,
          h: 0.9,
          fontFace: 'Arial',
          fontSize: 14,
          color: 'A3A3A3',
          valign: 'top',
        });
      }

      slide.addShape(pptx.ShapeType.line, {
        x: 0.6,
        y: 4.45,
        w: 5.7,
        h: 0,
        line: { color: '2A2A2A', width: 0.75 },
      });

      slide.addText(
        `${snapshot.profile.years_experience || '9+'} ${t.yearsExp}   ·   ${snapshot.profile.projects_shipped || '42'} ${t.shipped}`,
        {
          x: 0.6,
          y: 4.6,
          w: 5.7,
          h: 0.3,
          fontFace: 'Arial',
          fontSize: 9.5,
          bold: true,
          color: YELLOW,
          charSpacing: 1,
        }
      );

      slide.addText(snapshot.profile.location || '', {
        x: 0.6,
        y: 4.92,
        w: 5.7,
        h: 0.25,
        fontFace: 'Arial',
        fontSize: 9.5,
        color: '8A8A8A',
      });

      const portraitPath = resolveLocalImagePath(snapshot.profile.photo_url);
      if (portraitPath) {
        slide.addShape(pptx.ShapeType.rect, {
          x: 6.75,
          y: 0.85,
          w: 2.65,
          h: 3.65,
          fill: { color: INK },
          line: { color: '2A2A2A', width: 1 },
        });
        slide.addImage({
          path: portraitPath,
          x: 6.78,
          y: 0.88,
          w: 2.59,
          h: 3.59,
          sizing: { type: 'cover', w: 2.59, h: 3.59 },
        });
        slide.addText('FIG. 01', {
          x: 6.75,
          y: 4.56,
          w: 2.65,
          h: 0.25,
          fontFace: 'Arial',
          fontSize: 8,
          color: '8A8A8A',
        });
      }
    }

    if (section.id === 'about') {
      const num = String(++counter).padStart(2, '0');
      const slide = pptx.addSlide();
      addSlideChrome(slide, false, `${num} / ${t.about}`);

      slide.addText(pickLocalized(section.label, lang), {
        x: 0.6,
        y: 0.95,
        w: 3.0,
        h: 0.6,
        fontFace: 'Arial',
        fontSize: 28,
        bold: true,
        color: BLACK,
      });

      slide.addText(
        `${snapshot.profile.location}\n${snapshot.profile.email}\n\n${pickLocalized(snapshot.profile.availability, lang)}`,
        {
          x: 0.6,
          y: 1.75,
          w: 2.8,
          h: 2.4,
          fontFace: 'Arial',
          fontSize: 10.5,
          color: '525252',
          valign: 'top',
          lineSpacingMultiple: 1.35,
        }
      );

      slide.addText(truncateText(pickLocalized(snapshot.profile.bio, lang), 460), {
        x: 3.7,
        y: 1.0,
        w: 5.7,
        h: 2.0,
        fontFace: 'Arial',
        fontSize: 14,
        bold: false,
        color: BLACK,
        valign: 'top',
        lineSpacingMultiple: 1.3,
      });

      const bio2 = pickLocalized(snapshot.profile.secondary_bio, lang);
      if (bio2) {
        slide.addShape(pptx.ShapeType.line, {
          x: 3.7,
          y: 3.2,
          w: 5.7,
          h: 0,
          line: { color: 'D4D4D4', width: 0.75 },
        });
        slide.addText(truncateText(bio2, 360), {
          x: 3.7,
          y: 3.4,
          w: 5.7,
          h: 1.4,
          fontFace: 'Arial',
          fontSize: 11.5,
          color: '525252',
          valign: 'top',
          lineSpacingMultiple: 1.35,
        });
      }
    }

    if (section.id === 'skills' && snapshot.skills.length > 0) {
      const num = String(++counter).padStart(2, '0');
      const slide = pptx.addSlide();
      addSlideChrome(slide, true, `${num} / ${t.skills}`);

      slide.addText(pickLocalized(section.label, lang), {
        x: 0.6,
        y: 0.88,
        w: 8.8,
        h: 0.5,
        fontFace: 'Arial',
        fontSize: 26,
        bold: true,
        color: WHITE,
      });

      const grouped = new Map<string, Array<{ name: string; level: string }>>();
      for (const sk of snapshot.skills) {
        const cat = pickLocalized(sk.category, lang) || 'General';
        if (!grouped.has(cat)) grouped.set(cat, []);
        grouped.get(cat)!.push({ name: sk.name, level: pickLocalized(sk.level, lang) });
      }

      const entries = Array.from(grouped.entries()).slice(0, 6);
      const cols = entries.length > 4 ? 3 : 2;
      const colW = cols === 3 ? 2.82 : 4.25;
      const cardH = entries.length > 2 ? 1.58 : 2.6;
      entries.forEach(([cat, items], idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = 0.6 + col * (colW + 0.17);
        const y = 1.55 + row * (cardH + 0.18);

        slide.addShape(pptx.ShapeType.rect, {
          x,
          y,
          w: colW,
          h: cardH,
          fill: { color: INK },
          line: { color: '2A2A2A', width: 0.75 },
        });
        slide.addText(cat.toUpperCase(), {
          x: x + 0.18,
          y: y + 0.12,
          w: colW - 0.36,
          h: 0.25,
          fontFace: 'Arial',
          fontSize: 9.5,
          bold: true,
          color: YELLOW,
          charSpacing: 1.2,
        });
        const lines = truncateText(
          items.map((it) => (it.level ? `${it.name} (${it.level})` : it.name)).join('  ·  '),
          cols === 3 ? 128 : 230
        );
        slide.addText(lines, {
          x: x + 0.18,
          y: y + 0.42,
          w: colW - 0.36,
          h: cardH - 0.52,
          fontFace: 'Arial',
          fontSize: 10,
          color: WHITE,
          valign: 'top',
          lineSpacingMultiple: 1.28,
        });
      });
    }

    if (section.id === 'projects' && snapshot.projects.length > 0) {
      const num = String(++counter).padStart(2, '0');
      snapshot.projects.forEach((project, idx) => {
        const slide = pptx.addSlide();
        addSlideChrome(
          slide,
          false,
          `${num} / ${t.projects}  (${String(idx + 1).padStart(2, '0')} / ${String(
            snapshot.projects.length
          ).padStart(2, '0')})`
        );

        const imgPath = resolveLocalImagePath(project.thumbnail_url);
        const textW = imgPath ? 4.5 : 8.6;

        slide.addText(
          `${pickLocalized(project.category, lang).toUpperCase()}  ·  ${project.year}`,
          {
            x: 0.6,
            y: 1.0,
            w: textW,
            h: 0.28,
            fontFace: 'Arial',
            fontSize: 9.5,
            bold: true,
            color: '525252',
            charSpacing: 1.4,
          }
        );

        const projectTitle = pickLocalized(project.title, lang);
        slide.addText(truncateText(projectTitle, 90), {
          x: 0.6,
          y: 1.3,
          w: textW,
          h: 0.82,
          fontFace: 'Arial',
          fontSize: projectTitle.length > 44 ? 21 : 26,
          valign: 'top',
          bold: true,
          color: BLACK,
        });

        slide.addText(truncateText(pickLocalized(project.summary, lang), imgPath ? 170 : 240), {
          x: 0.6,
          y: 2.18,
          w: textW,
          h: 0.68,
          fontFace: 'Arial',
          fontSize: 11.5,
          bold: true,
          color: BLACK,
          valign: 'top',
        });

        const desc = pickLocalized(project.description, lang);
        if (desc) {
          slide.addText(truncateText(firstParagraph(desc), imgPath ? 300 : 460), {
            x: 0.6,
            y: 2.94,
            w: textW,
            h: 1.08,
            fontFace: 'Arial',
            fontSize: 10,
            color: '525252',
            valign: 'top',
            lineSpacingMultiple: 1.28,
          });
        }

        if (project.tech_tags.length > 0) {
          slide.addText(truncateText(project.tech_tags.join('  ·  '), imgPath ? 110 : 170), {
            x: 0.6,
            y: 4.18,
            w: textW,
            h: 0.3,
            fontFace: 'Arial',
            fontSize: 9.5,
            bold: true,
            color: BLACK,
          });
        }

        let lx = 0.6;
        if (isSafeHttpOrMailto(project.live_url)) {
          slide.addShape(pptx.ShapeType.rect, {
            x: lx,
            y: 4.58,
            w: 1.5,
            h: 0.36,
            fill: { color: YELLOW },
            line: { color: YELLOW, width: 0 },
          });
          slide.addText(`${t.liveSite} ↗`, {
            x: lx,
            y: 4.58,
            w: 1.5,
            h: 0.36,
            align: 'center',
            valign: 'middle',
            fontFace: 'Arial',
            fontSize: 9,
            bold: true,
            color: BLACK,
            hyperlink: { url: project.live_url },
          });
          lx += 1.65;
        }
        if (isSafeHttpOrMailto(project.repo_url)) {
          slide.addShape(pptx.ShapeType.rect, {
            x: lx,
            y: 4.58,
            w: 1.6,
            h: 0.36,
            fill: { color: WHITE },
            line: { color: BLACK, width: 0.75 },
          });
          slide.addText(`${t.repository} ↗`, {
            x: lx,
            y: 4.58,
            w: 1.6,
            h: 0.36,
            align: 'center',
            valign: 'middle',
            fontFace: 'Arial',
            fontSize: 9,
            bold: true,
            color: BLACK,
            hyperlink: { url: project.repo_url },
          });
        }

        if (imgPath) {
          slide.addShape(pptx.ShapeType.rect, {
            x: 5.4,
            y: 1.05,
            w: 4.0,
            h: 3.1,
            fill: { color: 'F2F2F2' },
            line: { color: 'D4D4D4', width: 0.75 },
          });
          slide.addImage({
            path: imgPath,
            x: 5.44,
            y: 1.09,
            w: 3.92,
            h: 3.02,
            sizing: { type: 'cover', w: 3.92, h: 3.02 },
          });
        }
      });
    }

    if (section.id === 'experience' && snapshot.experiences.length > 0) {
      const num = String(++counter).padStart(2, '0');
      const slide = pptx.addSlide();
      addSlideChrome(slide, true, `${num} / ${t.experience}`);

      slide.addText(pickLocalized(section.label, lang), {
        x: 0.6,
        y: 0.88,
        w: 8.8,
        h: 0.48,
        fontFace: 'Arial',
        fontSize: 24,
        bold: true,
        color: WHITE,
      });

      const work = snapshot.experiences.filter((e) => e.type === 'experience').slice(0, 3);
      const edu = snapshot.experiences.filter((e) => e.type === 'education').slice(0, 3);

      slide.addText(t.workHistory, {
        x: 0.6,
        y: 1.5,
        w: 4.2,
        h: 0.25,
        fontFace: 'Arial',
        fontSize: 9,
        bold: true,
        color: YELLOW,
        charSpacing: 1.4,
      });

      work.forEach((item, idx) => {
        const y = 1.85 + idx * 1.08;
        slide.addText(`${item.start_date} — ${pickLocalized(item.end_date, lang)}`, {
          x: 0.6,
          y,
          w: 4.2,
          h: 0.2,
          fontFace: 'Arial',
          fontSize: 8.5,
          color: '8A8A8A',
        });
        slide.addText(truncateText(pickLocalized(item.role, lang), 52), {
          x: 0.6,
          y: y + 0.19,
          w: 4.2,
          h: 0.26,
          fontFace: 'Arial',
          fontSize: 12,
          bold: true,
          color: WHITE,
        });
        slide.addText(`${item.organization}${item.location ? ` · ${item.location}` : ''}`, {
          x: 0.6,
          y: y + 0.44,
          w: 4.2,
          h: 0.2,
          fontFace: 'Arial',
          fontSize: 9.5,
          color: 'A3A3A3',
        });
        const desc = pickLocalized(item.description, lang);
        if (desc) {
          slide.addText(truncateText(desc, 118), {
            x: 0.6,
            y: y + 0.65,
            w: 4.2,
            h: 0.36,
            fontFace: 'Arial',
            fontSize: 8.2,
            color: '8A8A8A',
            valign: 'top',
          });
        }
      });

      slide.addText(t.education, {
        x: 5.2,
        y: 1.5,
        w: 4.2,
        h: 0.25,
        fontFace: 'Arial',
        fontSize: 9,
        bold: true,
        color: YELLOW,
        charSpacing: 1.4,
      });

      edu.forEach((item, idx) => {
        const y = 1.85 + idx * 1.25;
        slide.addText(`${item.start_date} — ${pickLocalized(item.end_date, lang)}`, {
          x: 5.2,
          y,
          w: 4.2,
          h: 0.2,
          fontFace: 'Arial',
          fontSize: 8.5,
          color: '8A8A8A',
        });
        slide.addText(truncateText(pickLocalized(item.role, lang), 64), {
          x: 5.2,
          y: y + 0.19,
          w: 4.2,
          h: 0.42,
          fontFace: 'Arial',
          fontSize: 11.5,
          bold: true,
          color: WHITE,
          valign: 'top',
        });
        slide.addText(`${item.organization}${item.location ? ` · ${item.location}` : ''}`, {
          x: 5.2,
          y: y + 0.62,
          w: 4.2,
          h: 0.22,
          fontFace: 'Arial',
          fontSize: 9.5,
          color: 'A3A3A3',
        });
      });
    }

    if (section.id === 'certifications' && snapshot.certifications.length > 0) {
      const num = String(++counter).padStart(2, '0');
      const slide = pptx.addSlide();
      addSlideChrome(slide, false, `${num} / ${t.certifications}`);

      slide.addText(pickLocalized(section.label, lang), {
        x: 0.6,
        y: 0.88,
        w: 8.8,
        h: 0.5,
        fontFace: 'Arial',
        fontSize: 26,
        bold: true,
        color: BLACK,
      });

      const certs = snapshot.certifications.slice(0, 3);
      const cardW = 2.76;
      certs.forEach((cert, idx) => {
        const x = 0.6 + idx * 3.02;
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y: 1.65,
          w: cardW,
          h: 3.0,
          fill: { color: WHITE },
          line: { color: BLACK, width: 0.75 },
        });
        slide.addShape(pptx.ShapeType.rect, {
          x,
          y: 4.59,
          w: cardW,
          h: 0.06,
          fill: { color: YELLOW },
          line: { color: YELLOW, width: 0 },
        });
        slide.addText(`${cert.issuer.toUpperCase()} · ${cert.issue_date}`, {
          x: x + 0.18,
          y: 1.84,
          w: cardW - 0.36,
          h: 0.24,
          fontFace: 'Arial',
          fontSize: 8,
          bold: true,
          color: '525252',
        });
        slide.addText(pickLocalized(cert.title, lang), {
          x: x + 0.18,
          y: 2.15,
          w: cardW - 0.36,
          h: 0.9,
          fontFace: 'Arial',
          fontSize: 13,
          bold: true,
          color: BLACK,
          valign: 'top',
        });
        const notes = pickLocalized(cert.notes, lang);
        if (notes) {
          slide.addText(truncateText(notes, 170), {
            x: x + 0.18,
            y: 3.1,
            w: cardW - 0.36,
            h: 0.8,
            fontFace: 'Arial',
            fontSize: 9.2,
            color: '525252',
            valign: 'top',
          });
        }
        slide.addText(isSafeHttpOrMailto(cert.credential_url) ? `${t.verify} ↗` : '', {
          x: x + 0.18,
          y: 4.18,
          w: cardW - 0.36,
          h: 0.25,
          fontFace: 'Arial',
          fontSize: 8,
          color: '525252',
          hyperlink: isSafeHttpOrMailto(cert.credential_url)
            ? { url: cert.credential_url }
            : undefined,
        });
      });
    }

    if (section.id === 'contact') {
      const num = String(++counter).padStart(2, '0');
      const slide = pptx.addSlide();
      addSlideChrome(slide, true, `${num} / ${t.contact}`);

      slide.addText(snapshot.profile.name, {
        x: 0.6,
        y: 1.25,
        w: 8.8,
        h: 0.85,
        fontFace: 'Arial',
        fontSize: 38,
        bold: true,
        color: WHITE,
      });

      const avail = pickLocalized(snapshot.profile.availability, lang);
      if (avail) {
        slide.addText(avail, {
          x: 0.6,
          y: 2.18,
          w: 7.5,
          h: 0.45,
          fontFace: 'Arial',
          fontSize: 13,
          color: 'A3A3A3',
        });
      }

      if (snapshot.profile.email) {
        slide.addShape(pptx.ShapeType.rect, {
          x: 0.6,
          y: 2.85,
          w: 3.6,
          h: 0.48,
          fill: { color: YELLOW },
          line: { color: YELLOW, width: 0 },
        });
        slide.addText(snapshot.profile.email, {
          x: 0.6,
          y: 2.85,
          w: 3.6,
          h: 0.48,
          align: 'center',
          valign: 'middle',
          fontFace: 'Arial',
          fontSize: 12,
          bold: true,
          color: BLACK,
          hyperlink: { url: `mailto:${snapshot.profile.email}` },
        });
      }

      snapshot.social_links.slice(0, 5).forEach((s, idx) => {
        const y = 3.65 + idx * 0.28;
        slide.addText(`${s.platform}:  ${s.label}`, {
          x: 0.6,
          y,
          w: 7.5,
          h: 0.24,
          fontFace: 'Arial',
          fontSize: 10.5,
          color: WHITE,
          hyperlink: isSafeHttpOrMailto(s.url) ? { url: s.url } : undefined,
        });
      });
    }
  }

  const out = await pptx.write({ outputType: 'nodebuffer' });
  return Buffer.isBuffer(out) ? out : Buffer.from(out as ArrayBuffer);
}
