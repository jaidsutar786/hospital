import { useState, useRef, useCallback, useEffect } from 'react';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import OfflineSyncBar from './OfflineSyncBar';
import useMediaQuery from '../hooks/useMediaQuery';

const DRAWER_WIDTH = 240;

export default function MainLayout({ children }) {
  const isMobile = useMediaQuery('(max-width: 700px)');
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile);
  const [flyoutOpen, setFlyoutOpen] = useState(false);
  const [hoverDisabled, setHoverDisabled] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(DRAWER_WIDTH);
  const isResizing = useRef(false);

  useEffect(() => {
    const mobileQuery = window.matchMedia('(max-width: 700px)');
    const closeSidebarOnMobile = (event) => {
      if (event.matches) setSidebarOpen(false);
    };
    mobileQuery.addEventListener('change', closeSidebarOnMobile);
    return () => mobileQuery.removeEventListener('change', closeSidebarOnMobile);
  }, []);

  const startResize = useCallback((event) => {
    isResizing.current = true;
    const startX = event.clientX;
    const startWidth = sidebarWidth;

    const onMove = (moveEvent) => {
      if (!isResizing.current) return;
      setSidebarWidth(Math.min(400, Math.max(180, startWidth + moveEvent.clientX - startX)));
    };
    const onUp = () => {
      isResizing.current = false;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }, [sidebarWidth]);

  const handleToggle = () => {
    setSidebarOpen((open) => !open);
    setHoverDisabled(true);
    setFlyoutOpen(false);
    setTimeout(() => setHoverDisabled(false), 300);
  };

  const handleToggleHoverEnter = () => {
    if (!isMobile && !sidebarOpen && !hoverDisabled) setFlyoutOpen(true);
  };

  return (
    <div style={{ display: 'flex', height: '100vh', width: '100%', backgroundColor: 'hsl(var(--background))' }}>
      {!isMobile && sidebarOpen && (
        <div style={{ width: sidebarWidth, flexShrink: 0, position: 'relative', zIndex: 100 }}>
          <Sidebar onToggle={handleToggle} width={sidebarWidth} />
          <div
            onMouseDown={startResize}
            style={{ position: 'absolute', top: 0, right: 0, width: 4, height: '100%', cursor: 'col-resize', zIndex: 101 }}
            onMouseEnter={(event) => { event.currentTarget.style.backgroundColor = 'hsl(var(--primary) / 0.4)'; }}
            onMouseLeave={(event) => { event.currentTarget.style.backgroundColor = 'transparent'; }}
          />
        </div>
      )}

      {!isMobile && !sidebarOpen && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            zIndex: 200,
            height: '100%',
            width: DRAWER_WIDTH,
            transform: flyoutOpen ? 'translateX(0)' : `translateX(-${DRAWER_WIDTH}px)`,
            transition: 'transform 0.22s ease',
            boxShadow: flyoutOpen ? 'var(--shadow-lg)' : 'none',
          }}
          onMouseEnter={() => !hoverDisabled && setFlyoutOpen(true)}
          onMouseLeave={() => setFlyoutOpen(false)}
        >
          <Sidebar onToggle={handleToggle} />
        </div>
      )}

      {isMobile && sidebarOpen && (
        <>
          <div
            onClick={handleToggle}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 390,
              backgroundColor: 'rgba(15, 23, 42, 0.35)',
              opacity: 1,
              transition: 'opacity 0.22s ease',
            }}
          />
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              zIndex: 400,
              height: '100%',
              width: 'min(82vw, 280px)',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <Sidebar onToggle={handleToggle} onNavigate={handleToggle} width={Math.min(DRAWER_WIDTH, 280)} />
          </div>
        </>
      )}

      <div style={{ display: 'flex', flex: 1, flexDirection: 'column', minWidth: 0 }}>
        <Navbar
          sidebarOpen={sidebarOpen}
          onToggle={handleToggle}
          onToggleHoverEnter={handleToggleHoverEnter}
          onToggleHoverLeave={() => setFlyoutOpen(false)}
        />
        <OfflineSyncBar />
        <main style={{ flex: 1, minHeight: 0, overflow: 'auto', color: 'hsl(var(--foreground))' }}>
          <div
            id="main-content"
            style={{ minHeight: '100%', padding: isMobile ? '14px 12px 18px' : '20px 24px 24px', boxSizing: 'border-box' }}
            className="scrollbar-thin"
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
