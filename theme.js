// Runs in <head>, before the page is drawn, so the saved colour theme is applied
// without a flash of the wrong one. It lives in its own file (not inline in the HTML)
// so the page's Content Security Policy can allow scripts from this site only.
(function () {
  var root = document.documentElement;
  // localStorage can throw in private windows, so a failure just keeps the default theme.
  try {
    var saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') root.setAttribute('data-theme', saved);
  } catch (e) {}
  // Marks that JavaScript is running; the stylesheet uses this to enable scroll effects.
  root.classList.add('js');
})();
