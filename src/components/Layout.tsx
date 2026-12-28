import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BookOpen,
  Bookmark,
  Home,
  Timer,
  UserRound
} from '../components/Icons';
import { Brand } from './Brand';
import { useStore } from '../lib/store';
import { getActiveWrongCount } from '../lib/selectors';
import { cx } from '../lib/utils';
import { useEffect } from 'react';

const NAV_ITEMS = [
  { to: '/', label: '首页', end: true },
  { to: '/practice', label: '练习', end: false },
  { to: '/exam', label: '模拟考试', end: false },
  { to: '/review', label: '题本', end: false }
];

const MOBILE_ITEMS = [
  { to: '/', label: '首页', icon: Home, end: true },
  { to: '/practice', label: '练习', icon: BookOpen, end: false },
  { to: '/exam', label: '模考', icon: Timer, end: false },
  { to: '/review', label: '题本', icon: Bookmark, end: false },
  { to: '/me', label: '我的', icon: UserRound, end: false }
];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export function Layout() {
  const { profile, data } = useStore();
  const location = useLocation();
  const focus = /^\/(practice|exam)\/[ABC]$/.test(location.pathname) || /^\/review\/study\//.test(location.pathname);
  const wrongCount = getActiveWrongCount(data);
  const initials = profile.id.slice(-2);

  return (
    <div className={cx('app-shell', focus && 'app-shell--focus')}>
      <ScrollToTop />
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <nav className="site-nav" aria-label="主导航">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => cx('nav-link', isActive && 'is-active')}
              >
                {item.label}
                {item.to === '/review' && wrongCount > 0 && <span className="nav-dot" aria-label={`${wrongCount} 道待巩固错题`} />}
              </NavLink>
            ))}
          </nav>
          <div className="header-right">
            <span className="header-local">
              <span className="local-dot" />
              本地档案
            </span>
            <NavLink to="/me" className={({ isActive }) => cx('profile-pill', isActive && 'is-active')} aria-label="我的本地档案">
              <span className="avatar avatar--sm">{initials}</span>
              <span className="profile-pill-text">
                <b>{profile.nickname}</b>
                <small>{profile.id}</small>
              </span>
            </NavLink>
          </div>
        </div>
      </header>

      <main className="site-main">
        <Outlet />
      </main>

      {!focus && (
        <footer className="site-footer">
          <div className="container footer-line">
            <span className="footer-desc">
              <b>火腿上岸</b> · 中国业余无线电考试备考工具
            </span>
            <span className="footer-copy">
              © {new Date().getFullYear()}{' '}
              <a href="https://bg7kuh.github.io/" target="_blank" rel="noreferrer">
                BG7KUH
              </a>
            </span>
          </div>
        </footer>
      )}

      <nav className="mobile-nav" aria-label="移动端导航">
        {MOBILE_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => cx('mobile-nav-item', isActive && 'is-active')}
            >
              <span className="mobile-nav-icon">
                <Icon size={21} strokeWidth={2.1} />
                {item.to === '/review' && wrongCount > 0 && <span className="mobile-badge">{wrongCount > 99 ? '99+' : wrongCount}</span>}
              </span>
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
