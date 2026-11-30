import { useEffect, useState, type ReactNode } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ToastHost } from './components/ui';
import { initAuth } from './lib/auth';
import { useAccess, useT } from './lib/hooks';
import { t as tr } from './i18n';
import { useReminders } from './lib/reminders';
import { useStore } from './lib/store';
import { isCloudEnabled } from './lib/supabase';
import AddExercise from './pages/AddExercise';
import AddFood from './pages/AddFood';
import Auth, { ResetPassword } from './pages/Auth';
import Community from './pages/Community';
import CustomFood from './pages/CustomFood';
import Diary from './pages/Diary';
import FoodDetail from './pages/FoodDetail';
import Fasting from './pages/Fasting';
import Journal from './pages/Journal';
import Me from './pages/Me';
import Onboarding from './pages/Onboarding';
import Premium from './pages/Premium';
import RecipeEdit from './pages/RecipeEdit';
import Recipes from './pages/Recipes';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Weight from './pages/Weight';

function useTheme() {
  const theme = useStore((s) => s.profile.theme);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);
}

function BottomNav() {
  const nav = useNavigate();
  const loc = useLocation();
  const t = useT();
  const date = new URLSearchParams(loc.search).get('date');
  return (
    <nav className="bottom-nav" aria-label={t('nav.main')}>
      <NavLink to="/" end><span className="i">📒</span>{t('nav.diary')}</NavLink>
      <NavLink to="/reports"><span className="i">📊</span>{t('nav.reports')}</NavLink>
      <div className="fab-wrap">
        <button className="fab" aria-label={t('nav.addFood')} onClick={() => nav('/add?meal=auto' + (date ? '&date=' + date : ''))}>+</button>
      </div>
      <NavLink to="/weight"><span className="i">⚖️</span>{t('nav.weight')}</NavLink>
      <NavLink to="/me"><span className="i">👤</span>{t('nav.me')}</NavLink>
    </nav>
  );
}

/** Deneme süresi bitmiş ve abonelik yoksa uygulamanın geri kalanını kilitler */
function Gate({ children }: { children: ReactNode }) {
  const access = useAccess();
  if (!access.hasAccess) return <Navigate to="/premium?locked=1" replace />;
  return <>{children}</>;
}

function Shell() {
  const onboarded = useStore((s) => s.profile.onboarded);
  const cloud = useStore((s) => s.cloud);
  const loc = useLocation();
  useT(); // dil değişince tüm kabuk yeniden çizilir
  useReminders();

  if (isCloudEnabled && !cloud && loc.pathname !== '/reset-password') {
    return (
      <Routes>
        <Route path="*" element={<Auth />} />
      </Routes>
    );
  }
  if (!onboarded && loc.pathname !== '/reset-password') return <Onboarding />;

  const showNav = ['/', '/reports', '/weight', '/me'].includes(loc.pathname);
  const g = (el: ReactNode) => <Gate>{el}</Gate>;
  return (
    <div className="app">
      <Routes>
        <Route path="/" element={g(<Diary />)} />
        <Route path="/add" element={g(<AddFood />)} />
        <Route path="/food/:id" element={g(<FoodDetail />)} />
        <Route path="/custom-food/:id?" element={g(<CustomFood />)} />
        <Route path="/recipes" element={g(<Recipes />)} />
        <Route path="/recipe/:id?" element={g(<RecipeEdit />)} />
        <Route path="/exercise" element={g(<AddExercise />)} />
        <Route path="/weight" element={g(<Weight />)} />
        <Route path="/reports" element={g(<Reports />)} />
        <Route path="/journal" element={g(<Journal />)} />
        <Route path="/fasting" element={g(<Fasting />)} />
        <Route path="/community" element={g(<Community />)} />
        <Route path="/me" element={<Me />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/premium" element={<Premium />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {showNav && <BottomNav />}
    </div>
  );
}

export default function App() {
  const [ready, setReady] = useState(!isCloudEnabled);
  useTheme();
  useEffect(() => {
    initAuth(() => setReady(true));
  }, []);
  if (!ready) {
    return (
      <div className="onb" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="logo" style={{ fontSize: 34 }}>Cal<span>tag</span></div>
        <p className="muted">{tr('common.loading')}</p>
      </div>
    );
  }
  return (
    <HashRouter>
      <Shell />
      <ToastHost />
    </HashRouter>
  );
}
