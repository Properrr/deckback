// First-run controls card. Params: title, footer (strings), rows ([control, action] pairs). Appended
// to documentElement over live Leanback; innerHTML goes through a Trusted Types policy (memoised on
// window.__dbTTP) because youtube.com/tv ignores a bare innerHTML assignment. Styled through a
// constructable sheet because its CSP drops style elements; the backdrop is also set through CSSOM.
(function (p) {
  var RULES = "#__deckback_help{position:fixed;inset:0;z-index:2147483646;" +
    "background:rgba(8,8,8,0.93);color:#fff;display:flex;flex-direction:column;" +
    "align-items:center;justify-content:center;gap:22px;" +
    "font:400 24px/1.35 system-ui,Roboto,Arial,sans-serif;}" +
    "#__deckback_help h2{margin:0;font-size:40px;font-weight:600;}" +
    "#__deckback_help table{border-collapse:collapse;font-size:26px;}" +
    "#__deckback_help td{padding:9px 26px;}" +
    "#__deckback_help td.k{text-align:right;color:#9fd0ff;font-weight:600;white-space:nowrap;}" +
    "#__deckback_help td.v{text-align:left;color:#eee;}" +
    "#__deckback_help .f{color:#9a9a9a;font-size:20px;}";
  try {
    if (!window.__dbHelpSheet) {
      var sheet = new CSSStyleSheet();
      sheet.replaceSync(RULES);
      document.adoptedStyleSheets = [].concat(document.adoptedStyleSheets || [], sheet);
      window.__dbHelpSheet = sheet;
    }
  } catch (e) {}
  var body = '';
  for (var i = 0; i < p.rows.length; i++) {
    body += "<tr><td class='k'>" + p.rows[i][0] + "</td><td class='v'>" + p.rows[i][1] + "</td></tr>";
  }
  var html = "<h2>" + p.title + "</h2><table>" + body +
    "</table><div class='f'>" + p.footer + "</div>";
  var h = html;
  try {
    var T = window.trustedTypes;
    if (T) {
      if (!window.__dbTTP)
        window.__dbTTP = T.createPolicy('deckback', { createHTML: function (x) { return x; } });
      h = window.__dbTTP.createHTML(html);
    }
  } catch (e) { h = html; }
  var id = '__deckback_help';
  var old = document.getElementById(id);
  if (old) old.remove();
  var d = document.createElement('div');
  d.id = id;
  d.innerHTML = h;
  d.style.setProperty('position', 'fixed');
  d.style.setProperty('inset', '0');
  d.style.setProperty('z-index', '2147483646');
  d.style.setProperty('background', 'rgba(8,8,8,0.93)');
  d.style.setProperty('color', '#fff');
  document.documentElement.appendChild(d);
  return true;
})
