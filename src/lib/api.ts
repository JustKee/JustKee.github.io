import type {
  AdminAuthStatus,
  Certification,
  ContactMessage,
  CvFilesMap,
  ExperienceItem,
  Lang,
  PortfolioData,
  Profile,
  Project,
  SectionConfig,
  SeoSettings,
  Skill,
  SocialLink,
} from '../types/portfolio';

/**
 * Static mode (GitHub Pages): there is no Express backend, so the public
 * portfolio is read from a committed snapshot (public/data/portfolio.json),
 * the contact form falls back to mailto:, and admin/export endpoints are
 * disabled in the UI. Enabled by building with VITE_STATIC_MODE=true
 * (see .github/workflows/deploy.yml). Local/full-stack runs are unchanged.
 */
export const isStaticMode = import.meta.env.VITE_STATIC_MODE === 'true';

let csrfTokenCache = '';

function readCookie(name: string): string {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

export function setCsrfToken(token: string): void {
  if (token) csrfTokenCache = token;
}

async function getCsrfToken(): Promise<string> {
  if (csrfTokenCache) return csrfTokenCache;
  const fromCookie = readCookie('portfolio_csrf_token');
  if (fromCookie) {
    csrfTokenCache = fromCookie;
    return fromCookie;
  }
  const res = await fetch('/api/admin/auth/csrf', { credentials: 'include' });
  if (res.ok) {
    const data = (await res.json()) as { csrfToken: string };
    csrfTokenCache = data.csrfToken;
    return csrfTokenCache;
  }
  return '';
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit & { csrf?: boolean } = {}
): Promise<T> {
  const { csrf = false, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);
  headers.set('X-Requested-With', 'XMLHttpRequest');

  if (rest.body && !(rest.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (csrf) {
    const token = await getCsrfToken();
    if (token) {
      headers.set('X-CSRF-Token', token);
    }
  }

  const res = await fetch(url, {
    credentials: 'include',
    headers,
    ...rest,
  });

  let payload: Record<string, unknown> = {};
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    payload = (await res.json()) as Record<string, unknown>;
  }

  if (!res.ok) {
    const msg =
      typeof payload.error === 'string'
        ? payload.error
        : `Request failed with status ${res.status}`;
    throw new ApiError(msg, res.status);
  }

  return payload as T;
}

// --- Public API ---

export const publicApi = {
  getPortfolio: () =>
    isStaticMode
      ? requestJson<PortfolioData>(`${import.meta.env.BASE_URL}data/portfolio.json`)
      : requestJson<PortfolioData>('/api/portfolio'),

  submitContact: (data: {
    name: string;
    email: string;
    subject: string;
    body: string;
    website?: string;
  }) =>
    requestJson<{ ok: boolean; id?: number; message: string }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  checkSecretRoute: (pathname: string) =>
    isStaticMode
      ? Promise.resolve({ isAdminRoute: false })
      : requestJson<{ isAdminRoute: boolean }>(
          `/api/route-check?path=${encodeURIComponent(pathname)}`
        ),

  downloadExport: async (format: 'pdf' | 'slides', lang: Lang): Promise<string> => {
    const res = await fetch(`/api/export/${format}?lang=${encodeURIComponent(lang)}`, {
      credentials: 'include',
    });

    if (!res.ok) {
      let message = `Export failed (${res.status})`;
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const body = (await res.json()) as { error?: string };
        if (typeof body.error === 'string' && body.error) {
          message = body.error;
        }
      }
      throw new ApiError(message, res.status);
    }

    const blob = await res.blob();
    const disposition = res.headers.get('content-disposition') || '';
    const match =
      disposition.match(/filename\*=UTF-8''([^;]+)/i) ||
      disposition.match(/filename="?([^";]+)"?/i);
    const fallbackExt = format === 'pdf' ? 'pdf' : 'pptx';
    const filename = match?.[1]
      ? decodeURIComponent(match[1])
      : `Portfolio-${lang.toUpperCase()}.${fallbackExt}`;

    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return filename;
  },
};

// --- Admin API ---

export const adminApi = {
  getAuthStatus: async () => {
    const data = await requestJson<AdminAuthStatus>('/api/admin/auth/status');
    setCsrfToken(data.csrfToken);
    return data;
  },

  setup: async (username: string, password: string) => {
    const data = await requestJson<{
      authenticated: boolean;
      username: string;
      csrfToken: string;
    }>('/api/admin/auth/setup', {
      method: 'POST',
      csrf: true,
      body: JSON.stringify({ username, password }),
    });
    setCsrfToken(data.csrfToken);
    return data;
  },

  login: async (username: string, password: string) => {
    const data = await requestJson<{
      authenticated: boolean;
      username: string;
      expiresAt: number;
      csrfToken: string;
    }>('/api/admin/auth/login', {
      method: 'POST',
      csrf: true,
      body: JSON.stringify({ username, password }),
    });
    setCsrfToken(data.csrfToken);
    return data;
  },

  logout: () =>
    requestJson<{ ok: boolean }>('/api/admin/auth/logout', {
      method: 'POST',
      csrf: true,
    }),

  getPortfolio: () => requestJson<PortfolioData>('/api/admin/portfolio'),

  publish: () =>
    requestJson<{ ok: boolean; last_published_at: string }>('/api/admin/publish', {
      method: 'POST',
      csrf: true,
    }),

  updateProfile: (profile: Omit<Profile, 'id' | 'updated_at'>) =>
    requestJson<{ profile: Profile; last_published_at: string }>('/api/admin/profile', {
      method: 'PUT',
      csrf: true,
      body: JSON.stringify(profile),
    }),

  updateSeo: (seo: Omit<SeoSettings, 'id' | 'updated_at'>) =>
    requestJson<{ seo: SeoSettings; last_published_at: string }>('/api/admin/seo', {
      method: 'PUT',
      csrf: true,
      body: JSON.stringify(seo),
    }),

  updateSections: (sections: SectionConfig[]) =>
    requestJson<{ sections: SectionConfig[]; last_published_at: string }>('/api/admin/sections', {
      method: 'PUT',
      csrf: true,
      body: JSON.stringify({ sections }),
    }),

  createSkill: (skill: Omit<Skill, 'id' | 'sort_order'>) =>
    requestJson<{ skill: Skill; last_published_at: string }>('/api/admin/skills', {
      method: 'POST',
      csrf: true,
      body: JSON.stringify(skill),
    }),

  updateSkill: (id: number, skill: Omit<Skill, 'id' | 'sort_order'>) =>
    requestJson<{ skill: Skill; last_published_at: string }>(`/api/admin/skills/${id}`, {
      method: 'PUT',
      csrf: true,
      body: JSON.stringify(skill),
    }),

  deleteSkill: (id: number) =>
    requestJson<{ ok: boolean; last_published_at: string }>(`/api/admin/skills/${id}`, {
      method: 'DELETE',
      csrf: true,
    }),

  createProject: (project: Omit<Project, 'id' | 'sort_order'>) =>
    requestJson<{ project: Project; last_published_at: string }>('/api/admin/projects', {
      method: 'POST',
      csrf: true,
      body: JSON.stringify(project),
    }),

  updateProject: (id: number, project: Omit<Project, 'id' | 'sort_order'>) =>
    requestJson<{ project: Project; last_published_at: string }>(`/api/admin/projects/${id}`, {
      method: 'PUT',
      csrf: true,
      body: JSON.stringify(project),
    }),

  deleteProject: (id: number) =>
    requestJson<{ ok: boolean; last_published_at: string }>(`/api/admin/projects/${id}`, {
      method: 'DELETE',
      csrf: true,
    }),

  reorderProjects: (ids: number[]) =>
    requestJson<{ projects: Project[]; last_published_at: string }>('/api/admin/projects/reorder', {
      method: 'PUT',
      csrf: true,
      body: JSON.stringify({ ids }),
    }),

  createExperience: (item: Omit<ExperienceItem, 'id' | 'sort_order'>) =>
    requestJson<{ experience: ExperienceItem; last_published_at: string }>(
      '/api/admin/experiences',
      {
        method: 'POST',
        csrf: true,
        body: JSON.stringify(item),
      }
    ),

  updateExperience: (id: number, item: Omit<ExperienceItem, 'id' | 'sort_order'>) =>
    requestJson<{ experience: ExperienceItem; last_published_at: string }>(
      `/api/admin/experiences/${id}`,
      {
        method: 'PUT',
        csrf: true,
        body: JSON.stringify(item),
      }
    ),

  deleteExperience: (id: number) =>
    requestJson<{ ok: boolean; last_published_at: string }>(`/api/admin/experiences/${id}`, {
      method: 'DELETE',
      csrf: true,
    }),

  createCertification: (item: Omit<Certification, 'id' | 'sort_order'>) =>
    requestJson<{ certification: Certification; last_published_at: string }>(
      '/api/admin/certifications',
      {
        method: 'POST',
        csrf: true,
        body: JSON.stringify(item),
      }
    ),

  updateCertification: (id: number, item: Omit<Certification, 'id' | 'sort_order'>) =>
    requestJson<{ certification: Certification; last_published_at: string }>(
      `/api/admin/certifications/${id}`,
      {
        method: 'PUT',
        csrf: true,
        body: JSON.stringify(item),
      }
    ),

  deleteCertification: (id: number) =>
    requestJson<{ ok: boolean; last_published_at: string }>(`/api/admin/certifications/${id}`, {
      method: 'DELETE',
      csrf: true,
    }),

  createSocial: (item: Omit<SocialLink, 'id' | 'sort_order'>) =>
    requestJson<{ social: SocialLink; last_published_at: string }>('/api/admin/socials', {
      method: 'POST',
      csrf: true,
      body: JSON.stringify(item),
    }),

  updateSocial: (id: number, item: Omit<SocialLink, 'id' | 'sort_order'>) =>
    requestJson<{ social: SocialLink; last_published_at: string }>(`/api/admin/socials/${id}`, {
      method: 'PUT',
      csrf: true,
      body: JSON.stringify(item),
    }),

  deleteSocial: (id: number) =>
    requestJson<{ ok: boolean; last_published_at: string }>(`/api/admin/socials/${id}`, {
      method: 'DELETE',
      csrf: true,
    }),

  getMessages: () => requestJson<{ messages: ContactMessage[] }>('/api/admin/messages'),

  markMessageRead: (id: number, is_read: boolean) =>
    requestJson<{ message: ContactMessage }>(`/api/admin/messages/${id}`, {
      method: 'PATCH',
      csrf: true,
      body: JSON.stringify({ is_read }),
    }),

  deleteMessage: (id: number) =>
    requestJson<{ ok: boolean }>(`/api/admin/messages/${id}`, {
      method: 'DELETE',
      csrf: true,
    }),

  uploadImage: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return requestJson<{ url: string; filename: string }>('/api/admin/upload/image', {
      method: 'POST',
      csrf: true,
      body: form,
    });
  },

  getCvFiles: () =>
    requestJson<{ cv_files: CvFilesMap; max_cv_size_mb: number }>('/api/admin/cv'),

  uploadCv: async (
    lang: Lang,
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<{ cv_files: CvFilesMap; last_published_at: string }> => {
    const token = await getCsrfToken();
    const form = new FormData();
    form.append('file', file);

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api/admin/cv/${encodeURIComponent(lang)}`);
      xhr.withCredentials = true;
      xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
      if (token) {
        xhr.setRequestHeader('X-CSRF-Token', token);
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      };

      xhr.onload = () => {
        let payload: Record<string, unknown> = {};
        try {
          payload = xhr.responseText ? (JSON.parse(xhr.responseText) as Record<string, unknown>) : {};
        } catch {
          payload = {};
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100);
          resolve(payload as { cv_files: CvFilesMap; last_published_at: string });
        } else {
          const msg =
            typeof payload.error === 'string'
              ? payload.error
              : `Upload failed with status ${xhr.status}`;
          reject(new ApiError(msg, xhr.status));
        }
      };

      xhr.onerror = () => {
        reject(new ApiError('Network error while uploading CV.', 0));
      };

      xhr.send(form);
    });
  },

  deleteCv: (lang: Lang) =>
    requestJson<{ ok: boolean; cv_files: CvFilesMap; last_published_at: string }>(
      `/api/admin/cv/${encodeURIComponent(lang)}`,
      {
        method: 'DELETE',
        csrf: true,
      }
    ),
};
