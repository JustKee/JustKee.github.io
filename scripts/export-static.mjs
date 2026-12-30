#!/usr/bin/env node
/**
 * Export the local CMS database to the static GitHub Pages snapshot.
 *
 * The deployed site (https://justkee.github.io/) is static: it reads
 * public/data/portfolio.json, not the Express/MySQL backend, and the
 * admin page only works against the local full-stack server. So the
 * sync flow is:
 *
 *   1. Start Laragon (MySQL) and the app:  npm run dev
 *   2. Edit content in the local admin page (saved to MySQL/phpMyAdmin).
 *   3. Export:                              npm run export:static
 *   4. Commit + push public/data/portfolio.json (and public/uploads/
 *      if images changed). GitHub Actions redeploys automatically.
 *
 * This script reads the same payload the public site uses
 * (GET /api/portfolio), so localized fields, ordering, and section
 * visibility match the local site exactly — no phpMyAdmin SQL export
 * or manual table conversion needed.
 *
 * Images referenced as /uploads/<file> are copied from ./uploads/ to
 * public/uploads/ so they are committed and served by Pages at the
 * same URL. The public CV (public/CV - Rizki Ramdani.pdf, no phone
 * number) is served as a static file; cv_files points to it so the
 * download-CV button shows in static mode. Private CV metadata from
 * the local database is never published.
 *
 * Override the API origin with PORTFOLIO_API_URL if the dev server
 * runs elsewhere, e.g. PORTFOLIO_API_URL=http://localhost:3000
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiOrigin = (process.env.PORTFOLIO_API_URL || 'http://localhost:3000').replace(/\/$/, '');
const apiUrl = `${apiOrigin}/api/portfolio`;
const outFile = path.join(rootDir, 'public', 'data', 'portfolio.json');

async function main() {
  let res;
  try {
    res = await fetch(apiUrl);
  } catch {
    console.error(`Tidak bisa menghubungi ${apiUrl}.`);
    console.error('Pastikan Laragon (MySQL) menyala dan server lokal berjalan: npm run dev');
    process.exit(1);
  }
  if (!res.ok) {
    console.error(`GET ${apiUrl} gagal: HTTP ${res.status}`);
    process.exit(1);
  }

  const data = await res.json();
  if (!data?.profile?.name || !Array.isArray(data.sections)) {
    console.error('Respons /api/portfolio tidak berbentuk snapshot portofolio. Ekspor dibatalkan.');
    process.exit(1);
  }

  // Static mode has no /api/cv endpoint; point cv_files at the public
  // static CV instead and never publish private CV metadata.
  const hadCv = Boolean(data.cv_files?.en || data.cv_files?.id);
  const publicCv = (lang) => ({ lang, original_filename: 'CV - Rizki Ramdani.pdf', size_bytes: 0, uploaded_at: new Date().toISOString() });
  data.cv_files = { en: publicCv('en'), id: publicCv('id') };
  delete data.max_cv_size_mb;
  delete data.unread_messages;
  data.last_published_at = new Date().toISOString();

  // Copy referenced upload images into public/uploads/ (same URL path).
  const uploadUrls = new Set();
  const collect = (value) => {
    if (typeof value === 'string' && value.startsWith('/uploads/')) uploadUrls.add(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  };
  collect(data);

  const copied = [];
  const missing = [];
  for (const url of uploadUrls) {
    const rel = decodeURIComponent(url.slice('/uploads/'.length));
    const src = path.join(rootDir, 'uploads', rel);
    const dest = path.join(rootDir, 'public', 'uploads', rel);
    if (!src.startsWith(path.join(rootDir, 'uploads') + path.sep) || !fs.existsSync(src)) {
      missing.push(url);
      continue;
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
    copied.push(url);
  }

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, `${JSON.stringify(data, null, 2)}\n`);

  console.log(`Snapshot ditulis: public/data/portfolio.json`);
  console.log(
    `  profil: ${data.profile.name} | proyek: ${data.projects?.length ?? 0} | ` +
      `skill: ${data.skills?.length ?? 0} | pengalaman: ${data.experiences?.length ?? 0} | ` +
      `sertifikat: ${data.certifications?.length ?? 0}`
  );
  if (copied.length) console.log(`  gambar disalin ke public/uploads/: ${copied.join(', ')}`);
  if (missing.length) {
    console.warn(`  PERINGATAN gambar tidak ditemukan di ./uploads/: ${missing.join(', ')}`);
  }
  if (hadCv) {
    console.warn('  Catatan: CV di database lokal tidak ikut diekspor (tetap privat).');
  }
  console.log('\nLangkah berikutnya:');
  console.log('  git add public/data/portfolio.json public/uploads');
  console.log('  git commit -m "Update portfolio content"');
  console.log('  git push');
  console.log('GitHub Actions akan deploy ulang ke https://justkee.github.io/ otomatis.');
}

main().catch((err) => {
  console.error('Ekspor gagal:', err instanceof Error ? err.message : err);
  process.exit(1);
});
