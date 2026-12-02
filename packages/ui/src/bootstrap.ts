export const themeBootstrap = `(() => {
  const root = document.documentElement;
  const gallery = ['/design-system','/dev/gallery'].includes(location.pathname);
  const query = new URLSearchParams(location.search);
  const override = gallery && query.get('theme');
  let saved;
  try { saved = localStorage.getItem('bhava-theme'); } catch {}
  const choice = ['light','dark'].includes(override) ? override : saved;
  root.dataset.theme = ['light','dark'].includes(choice) ? choice : 'system';
  const page = getComputedStyle(root).getPropertyValue('--page').trim();
  if (page) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', page);
  const lang = query.get('lang');
  if (['en','kn','hi'].includes(lang)) root.lang = lang;
})();`;
