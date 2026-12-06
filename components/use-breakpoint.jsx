const getBreakpoint = (w, h) => ({
  isMobile: w <= 480,
  isTablet: w > 480 && w <= 768,
  isDesktop: w > 768,
  isShortScreen: h < 500,
  isUltrawide: w > 1920 && w / h > 2.0,
  isLandscape: w > h,
  isWide: w >= 1100,
});
const BP_isTyping = el => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');

function useBreakpoint() {
  const [bp, setBp] = React.useState(() => getBreakpoint(window.innerWidth, window.innerHeight));

  React.useEffect(() => {
    let raf;
    const handler = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (!BP_isTyping(document.activeElement)) setBp(getBreakpoint(window.innerWidth, window.innerHeight));
      });
    };
    window.addEventListener('resize', handler);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handler);
    };
  }, []);

  return bp;
}

Object.assign(window, { useBreakpoint });
