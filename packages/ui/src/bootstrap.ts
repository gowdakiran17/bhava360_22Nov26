export const themeBootstrap = `(() => {
  const root = document.documentElement;
  const gallery = location.pathname === '/dev/gallery';
  const query = new URLSearchParams(location.search);
  const override = gallery && query.get('theme');
  let saved;
  try { saved = localStorage.getItem('bhava-theme'); } catch {}
  const choice = ['light','dark'].includes(override) ? override : saved;
  root.dataset.theme = ['light','dark'].includes(choice) ? choice : 'system';
  const lang = query.get('lang');
  if (['en','kn','hi'].includes(lang)) root.lang = lang;
})();`;
