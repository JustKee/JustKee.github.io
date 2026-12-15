import { MotionConfig } from 'motion/react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { isStaticMode } from './lib/api';
import { I18nProvider } from './lib/i18n';
import { ThemeProvider } from './lib/theme';
import { AdminGate } from './pages/AdminGate';
import { PublicPortfolio } from './pages/PublicPortfolio';

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <MotionConfig reducedMotion="user">
          <Routes>
            <Route path="/" element={<PublicPortfolio />} />
            {/* Static (GitHub Pages) builds have no admin backend: unknown
                paths go home. Full-stack builds verify the secret admin
                path server-side against ADMIN_PATH. */}
            <Route
              path="*"
              element={isStaticMode ? <Navigate to="/" replace /> : <AdminGate />}
            />
          </Routes>
        </MotionConfig>
      </I18nProvider>
    </ThemeProvider>
  );
}
