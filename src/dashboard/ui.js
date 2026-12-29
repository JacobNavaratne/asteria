/**
 * Asteria's shared visual language, built on the Hack Club design system
 * (design.hackclub.com) in Gruvbox Dark.
 *
 * Phantom Sans for interface text, Zarathustra for display headings, pill
 * controls, generous rounding and Hack Club's semantic tokens. All surfaces are
 * Gruvbox Dark; Catboy stays available as the last optional theme.
 */

export const FONT_FACES = `
@font-face{font-family:'Phantom Sans';src:url('/assets/fonts/phantom-sans-350.woff2') format('woff2');font-weight:350;font-style:normal;font-display:swap}
@font-face{font-family:'Phantom Sans';src:url('/assets/fonts/phantom-sans-350-italic.woff2') format('woff2');font-weight:350;font-style:italic;font-display:swap}
@font-face{font-family:'Phantom Sans';src:url('/assets/fonts/phantom-sans-400.woff2') format('woff2');font-weight:400;font-style:normal;font-display:swap}
@font-face{font-family:'Phantom Sans';src:url('/assets/fonts/phantom-sans-400-italic.woff2') format('woff2');font-weight:400;font-style:italic;font-display:swap}
@font-face{font-family:'Phantom Sans';src:url('/assets/fonts/phantom-sans-500.woff2') format('woff2');font-weight:500;font-style:normal;font-display:swap}
@font-face{font-family:'Phantom Sans';src:url('/assets/fonts/phantom-sans-500-italic.woff2') format('woff2');font-weight:500;font-style:italic;font-display:swap}
@font-face{font-family:'Phantom Sans';src:url('/assets/fonts/phantom-sans-600.woff2') format('woff2');font-weight:600;font-style:normal;font-display:swap}
@font-face{font-family:'Phantom Sans';src:url('/assets/fonts/phantom-sans-600-italic.woff2') format('woff2');font-weight:600;font-style:italic;font-display:swap}
@font-face{font-family:'Phantom Sans';src:url('/assets/fonts/phantom-sans-700.woff2') format('woff2');font-weight:700;font-style:normal;font-display:swap}
@font-face{font-family:'Phantom Sans';src:url('/assets/fonts/phantom-sans-700-italic.woff2') format('woff2');font-weight:700;font-style:italic;font-display:swap}
@font-face{font-family:'Zarathustra';src:url('/assets/fonts/zarathustra-400.woff2') format('woff2');font-weight:400;font-style:normal;font-display:swap}
`;

/**
 * Theme choices in the order they appear on the Settings page. Gruvbox Dark is
 * the default everywhere; Catboy is deliberately last.
 */
export const ORBIT_THEMES = [
  { id: 'gruvbox', name: 'Gruvbox Dark', desc: 'Warm dark palette, Hack Club type and contrast.' },
  { id: 'catboy', name: 'Catboy', desc: 'Midnight blue with cyan and pink.' },
];

export function normalizeTheme(value) {
  const id = String(value || '')
    .trim()
    .toLowerCase();
  return ORBIT_THEMES.some((theme) => theme.id === id) ? id : 'gruvbox';
}

/**
 * Runs in the head before the body paints, so a saved theme does not flash the
 * default while the page loads. Signed-in pages set data-theme from the
 * account setting and this only fills in the public pages.
 */
export const THEME_BOOT = `<script>(function(){try{var r=document.documentElement;var t=localStorage.getItem('asteria-theme');if(t==='catboy'&&(!r.dataset.theme||r.dataset.theme==='gruvbox')){r.dataset.theme=t;}}catch(e){}
(function(){
  var audio=null;
  function isCatboy(){return document.documentElement.dataset.theme==='catboy';}
  function playCatSound(){
    if(!isCatboy())return;
    try{
      if(!audio){audio=new Audio('/assets/catboy-button.mp3');audio.preload='auto';}
      try{audio.currentTime=0;}catch(e){}
      var playback=audio.play();
      if(playback&&playback.catch)playback.catch(function(){});
    }catch(e){}
  }
  document.addEventListener('click',function(event){
    var target=event.target;
    if(!target||!target.closest)return;
    var el=target.closest('button,[role="button"],input[type="button"],input[type="submit"],input[type="reset"],a.btn,a.hc-button,hc-button,.btn');
    if(!el||el.disabled||el.getAttribute('aria-disabled')==='true')return;
    playCatSound();
  },true);
})();
})();</script>`;

export const TOKENS = `
:root{
  color-scheme:dark;
  --hc-red:#ec3750;--hc-orange:#ff8c37;--hc-yellow:#f1c40f;--hc-green:#33d6a6;
  --hc-cyan:#5bc0de;--hc-blue:#338eda;--hc-purple:#a633d6;--hc-gray:#8492a6;
  --hc-ink:#1d2021;--hc-ink2:#282828;--hc-paper:#fbf1c7;--hc-cream:#ebdbb2;--hc-black:#141617;
  --hc-font-sans:'Phantom Sans',system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;
  --hc-font-display:'Zarathustra','Iowan Old Style',Georgia,serif;
  --hc-font-mono:ui-monospace,'SF Mono','Roboto Mono',Menlo,Consolas,monospace;
  --hc-background:#1d2021;--hc-foreground:#ebdbb2;--hc-surface:#282828;--hc-surface-hover:#3c3836;
  --hc-border:rgba(235,219,178,.14);--hc-muted:#a89984;--hc-nav-bg:rgba(29,32,33,.86);--hc-red-text:#fb4934;
  --hc-radius-card:16px;--hc-radius-pill:9999px;
  --hc-shadow-card:0 1px 0 rgba(251,241,199,.05) inset,0 8px 24px rgba(0,0,0,.28);
  --hc-shadow-raised:0 2px 0 rgba(251,241,199,.06) inset,0 12px 30px rgba(0,0,0,.32);
  --hc-ease-playful:cubic-bezier(.25,.46,.45,.94);

  --font-sans:var(--hc-font-sans);
  --font-body:var(--font-sans);--font-heading:var(--hc-font-display);
  --font-mono:var(--hc-font-mono);

  --bg-app:#1d2021;--bg:#1d2021;--bg-sheet:#282828;--surface:#282828;--panel:#282828;--raised:#3c3836;--sunken:#202324;
  --bg-2:#32302f;--hover:#3c3836;--bg-hover:#3c3836;--bg-active:#504945;
  --text-default:#ebdbb2;--text:#ebdbb2;--ink:#ebdbb2;--ink-2:#d5c4a1;--ink-3:#bdae93;
  --muted:#a89984;--text-muted:#a89984;--faint:#928374;--text-faint:#928374;
  --line:rgba(235,219,178,.14);--line-2:rgba(235,219,178,.24);--hair:rgba(235,219,178,.12);--hair-strong:rgba(235,219,178,.24);
  --border-default:rgba(235,219,178,.14);--border-strong:rgba(235,219,178,.26);
  --accent:#fabd2f;--accent-hover:#fe8019;--accent-2:#fe8019;--accent-bright:#fabd2f;
  --accent-soft:rgba(250,189,47,.15);--accent-contrast:#1d2021;--on-accent:#1d2021;--ctp-crust:#1d2021;
  --crimson:#fb4934;--crimson-soft:rgba(251,73,52,.16);--red:#fb4934;
  --gold:#fabd2f;--gold-soft:rgba(250,189,47,.15);--bronze:#fe8019;--silver:#a89984;
  --green:#b8bb26;--green-soft:rgba(184,187,38,.14);--amber:#fabd2f;--amber-soft:rgba(250,189,47,.14);
  --blue:#83a598;--blue-soft:rgba(131,165,152,.16);--yellow:#fabd2f;--orange:#fe8019;
  --tint:rgba(250,189,47,.07);--tint-2:rgba(250,189,47,.13);--glow:rgba(250,189,47,.09);
  --ring:rgba(250,189,47,.35);--ring-strong:rgba(250,189,47,.6);
  --red-tint:rgba(251,73,52,.12);--red-ring:rgba(251,73,52,.4);
  --stage-top:#282828;--stage-bottom:#1d2021;
  --lift:0 0 0 1px var(--border-default),0 2px 6px rgba(0,0,0,.24);
  --shadow:rgba(0,0,0,.4);
  --shadow-raised:0 0 0 1px var(--border-default),0 2px 6px rgba(0,0,0,.22);
  --shadow-glass:0 0 0 1px var(--border-default),0 24px 48px -24px rgba(0,0,0,.7);
  --shadow-card:0 0 0 1px var(--border-default),0 10px 26px -18px rgba(0,0,0,.6);
  --glass:color-mix(in oklab,var(--bg-sheet) 88%,transparent);
  --radius-control:12px;--radius-card:16px;--radius-panel:20px;
  --r:12px;--r-sm:8px;--r-lg:16px;
  --sans:var(--font-sans);--mono:var(--font-mono);
  --ease:var(--hc-ease-playful);
}
:root[data-theme='catboy']{
  color-scheme:dark;
  --bg-app:#080d1a;--bg:#080d1a;--bg-sheet:#0b1222;--surface:#111a2e;--panel:#111a2e;--raised:#17223a;--sunken:#0b1222;
  --bg-2:#111a2e;--hover:#1c2942;--bg-hover:#1c2942;--bg-active:#27385a;
  --text-default:#eaf3ff;--text:#eaf3ff;--ink:#eaf3ff;--ink-2:#c3d4ee;--ink-3:#93a8c9;
  --muted:#9cb1d1;--text-muted:#9cb1d1;--faint:#7f95b8;--text-faint:#7f95b8;
  --line:#223150;--line-2:#334a73;--hair:#223150;--hair-strong:#334a73;
  --border-default:#223150;--border-strong:#334a73;
  --accent:#ff7ac8;--accent-hover:#ffa3dc;--accent-2:#ffa3dc;--accent-bright:#ff7ac8;
  --accent-soft:#3a1631;--accent-contrast:#080d1a;--on-accent:#080d1a;--ctp-crust:#080d1a;
  --crimson:#ff7a90;--crimson-soft:#3a1420;--red:#ff7a90;
  --gold:#facc15;--gold-soft:#332a17;--bronze:#fb923c;--silver:#a9bad6;
  --green:#5eead4;--green-soft:#0d2d2d;--amber:#fbbf24;--amber-soft:#2b2213;
  --blue:#7dd3fc;--blue-soft:#10283d;--yellow:#facc15;--orange:#fb923c;
  --tint:rgba(125,211,252,.08);--tint-2:rgba(255,122,200,.14);--glow:rgba(125,211,252,.12);
  --ring:rgba(255,122,200,.4);--ring-strong:rgba(255,122,200,.65);
  --red-tint:#2a1220;--red-ring:#7f1d4a;
  --stage-top:#111a2e;--stage-bottom:#0b1222;
  --glass:color-mix(in oklab,var(--bg-sheet) 88%,transparent);
  --hc-background:#080d1a;--hc-foreground:#eaf3ff;--hc-surface:#111a2e;--hc-surface-hover:#1c2942;
  --hc-border:rgba(234,243,255,.14);--hc-muted:#9cb1d1;--hc-nav-bg:rgba(8,13,26,.86);--hc-red-text:#ff7ac8;
}
:root[data-theme='catboy'] body{
  background-image:radial-gradient(circle at 12% -10%,rgba(125,211,252,.15),transparent 42%),
    radial-gradient(circle at 88% 108%,rgba(255,122,200,.14),transparent 40%);
  background-attachment:fixed;
}
/* Hack Club's own dark-mode tokens are more specific than :root; pin the
   Gruvbox semantic surface colours over them so HC components sit on the
   Asteria palette instead of reverting to near-black neutral surfaces. */
:root:not([data-theme='light']):not(.light){
  --hc-background:#1d2021;--hc-foreground:#ebdbb2;--hc-surface:#282828;--hc-surface-hover:#3c3836;
  --hc-border:rgba(235,219,178,.14);--hc-muted:#a89984;--hc-nav-bg:rgba(29,32,33,.86);--hc-red-text:#fb4934;
}
:root[data-theme='catboy']{
  --hc-background:#080d1a;--hc-foreground:#eaf3ff;--hc-surface:#111a2e;--hc-surface-hover:#1c2942;
  --hc-border:rgba(234,243,255,.14);--hc-muted:#9cb1d1;--hc-nav-bg:rgba(8,13,26,.86);--hc-red-text:#ff7ac8;
}
`;

export const BASE = `
*{box-sizing:border-box}
html{-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;font-family:var(--font-sans);font-size:14px;line-height:1.5;
  background:var(--bg-app);color:var(--text-default);font-weight:400;
  -webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:var(--accent);text-decoration:none}
a:hover{color:var(--accent-hover)}
h1,h2,h3,h4{margin:0;font-family:var(--font-heading);font-weight:400;letter-spacing:0;line-height:1.05}
p{margin:0}
button,input,select,textarea{font:inherit;color:inherit}
img{max-width:100%}
svg{display:block}
::selection{background:var(--accent-soft);color:var(--text-default)}
.hidden{display:none !important}
.mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums}
.muted{color:var(--text-muted)}
.small{font-size:12px}
.nowrap{white-space:nowrap}
.sub{color:var(--text-muted);font-size:12px}
.kicker{margin:0 0 6px;font-size:11px;font-weight:650;letter-spacing:.09em;text-transform:uppercase;color:var(--accent)}
.label{font-size:11px;font-weight:650;letter-spacing:.08em;text-transform:uppercase;color:var(--text-faint)}

/* --- buttons --- */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:38px;padding:0 18px;
  border-radius:var(--hc-radius-pill);border:1px solid transparent;font-weight:600;font-size:13.5px;cursor:pointer;
  white-space:nowrap;background:var(--accent);color:var(--on-accent);
  box-shadow:0 2px 0 rgba(0,0,0,.22);
  transition:transform 160ms var(--ease),background 160ms var(--ease),border-color 160ms var(--ease),box-shadow 160ms var(--ease)}
.btn:hover{background:var(--accent-hover);color:var(--on-accent);text-decoration:none}
.btn:active{transform:scale(.97)}
.btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.btn.ghost{background:var(--bg-surface);color:var(--text-default);border-color:var(--border-default);box-shadow:var(--shadow-raised)}
.btn.ghost:hover{background:var(--bg-hover);color:var(--text-default)}
.btn.danger{background:var(--bg-surface);color:var(--crimson);border-color:color-mix(in oklab,var(--crimson) 45%,transparent);box-shadow:none}
.btn.danger:hover{background:var(--crimson-soft)}
.btn.tiny{height:30px;padding:0 12px;font-size:12.5px;border-radius:var(--hc-radius-pill)}
.btn[disabled]{opacity:.55;cursor:default}
.linkish{background:none;border:0;padding:0;font:inherit;color:var(--accent);cursor:pointer}
.linkish:hover{text-decoration:underline}

/* --- forms --- */
.field{display:flex;flex-direction:column;gap:5px;font-weight:550;font-size:12.5px}
.field label,.field>label{font-size:12.5px;font-weight:550;color:var(--text-default);letter-spacing:0;text-transform:none}
.input,.field input,.field textarea,.field select{width:100%;min-height:38px;padding:8px 13px;border-radius:12px;
  border:1px solid var(--border-default);background:var(--bg-surface);color:var(--text-default);
  box-shadow:inset 0 1px 2px rgb(0 0 0 / .02);font-weight:450;outline:none;font-size:13.5px}
.input:focus,.field input:focus,.field textarea:focus,.field select:focus{border-color:var(--accent);
  box-shadow:0 0 0 3px color-mix(in oklab,var(--accent) 22%,transparent);outline:none}
textarea{resize:vertical;min-height:84px;font-family:var(--font-mono);font-size:12.5px;line-height:1.5}
.hint{font-size:12px;color:var(--text-muted);font-weight:450;line-height:1.45}

/* --- switches --- */
.sw{position:relative;display:inline-block;width:38px;height:22px;flex:none}
.sw input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer}
.sw i{position:absolute;inset:0;background:var(--bg-sunken);border:1px solid var(--border-default);border-radius:99px;transition:background .12s}
.sw i::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--text-faint);transition:transform .12s,background .12s}
.sw input:checked+i{background:var(--accent-soft);border-color:var(--accent)}
.sw input:checked+i::after{transform:translateX(16px);background:var(--accent)}
.sw input:focus-visible+i{outline:2px solid var(--accent);outline-offset:2px}

/* --- badges / chips --- */
.tag{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;border:0;
  font-size:11.5px;font-weight:600;background:var(--bg-sunken);color:var(--text-muted);white-space:nowrap}
.tag.ok{background:var(--green-soft);color:var(--green)}
.tag.warn{background:var(--amber-soft);color:var(--amber)}
.tag.bad{background:var(--crimson-soft);color:var(--crimson)}
.dot{width:7px;height:7px;border-radius:50%;background:var(--text-faint);flex:none;display:inline-block}
.dot.on{background:var(--green);box-shadow:0 0 0 3px color-mix(in oklab,var(--green) 22%,transparent)}
.dot.warn{background:var(--amber)}
.chips{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.chip{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 7px;border:1px solid var(--border-default);
  border-radius:999px;font-size:12px;color:var(--text-default);background:var(--bg-surface)}
.chip img{width:18px;height:18px;border-radius:50%}
.chip button{background:none;border:0;color:var(--text-muted);cursor:pointer;padding:0 1px;font-size:13px}
.chip button:hover{color:var(--crimson)}

/* --- tables --- */
.table-wrap{overflow-x:auto;border-radius:var(--radius-card);box-shadow:var(--shadow-card);background:var(--bg-surface);-webkit-overflow-scrolling:touch}
.panel.flush>.table-wrap{box-shadow:none;border-radius:0;background:transparent}
table{width:100%;border-collapse:collapse;background:var(--bg-surface);font-size:13px}
thead th{text-align:left;padding:10px 12px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;
  color:var(--text-faint);font-weight:650;border-bottom:1px solid var(--border-default);white-space:nowrap}
tbody td{padding:10px 12px;border-bottom:1px solid var(--border-default);vertical-align:middle}
tbody tr:last-child td{border-bottom:0}
tbody tr:hover td{background:var(--bg-hover)}
td.num,th.num{text-align:right;font-family:var(--font-mono);font-variant-numeric:tabular-nums;white-space:nowrap}
td.act{text-align:right;white-space:nowrap}
.empty-cell{text-align:center;color:var(--text-muted);padding:26px 12px !important}
.optin-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding-bottom:10px;
  margin-bottom:6px;border-bottom:1px solid var(--border-default)}
.stack{display:grid;gap:2px;min-width:0}
.stack .name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* --- avatars --- */
.av{width:30px;height:30px;border-radius:50%;background:var(--bg-sunken);object-fit:cover;flex:none;
  display:inline-grid;place-items:center;font-size:11px;font-weight:650;color:var(--text-muted)}
.cell-person{display:flex;align-items:center;gap:10px;min-width:0}

/* --- page structure (app) --- */
.page{max-width:1120px;margin:0 auto;padding:0 0 56px}
.page-head{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:76px;
  padding:14px 0;margin-bottom:16px;border-bottom:1px solid var(--border-default);
  position:sticky;top:0;z-index:30;background:color-mix(in oklab,var(--bg-app) 88%,transparent);
  backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);flex-wrap:wrap}
.page-head h1{font-size:30px;font-weight:400;letter-spacing:0;line-height:1}
.page-head .desc{margin-top:2px;color:var(--text-muted);font-size:12.5px;max-width:70ch}
.page-head .actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.section{margin-bottom:12px}
.section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;margin-bottom:10px}
.section-head h2{margin:0;font-size:16px;font-weight:600;letter-spacing:-.01em}
.panel{background:var(--bg-surface);border-radius:var(--radius-card);box-shadow:var(--shadow-card);padding:18px 20px}
.section-head h2{font-family:var(--font-heading);font-size:24px;font-weight:400}
.panel.flush{padding:0;overflow:hidden}
.panel.flush table thead th:first-child,.panel.flush table tbody td:first-child{padding-left:16px}
.panel.flush table thead th:last-child,.panel.flush table tbody td:last-child{padding-right:16px}
.grid-2{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:12px;align-items:start}
.split{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:12px}
@media (max-width:820px){.grid-2,.split{grid-template-columns:1fr}}

/* --- kpis / stat cards --- */
.kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:12px}
.kpi{background:var(--bg-surface);border-radius:var(--radius-card);box-shadow:var(--shadow-card);padding:16px 18px}
.kpi .k{font-size:12px;color:var(--text-muted);font-weight:550}
.kpi .v{margin-top:6px;font-family:var(--font-heading);font-size:32px;line-height:1;font-weight:400;letter-spacing:0;font-variant-numeric:tabular-nums}
.kpi .h{margin-top:6px;font-size:11.5px;color:var(--text-faint)}
.kpis.four{grid-template-columns:repeat(4,minmax(0,1fr))}
@media (max-width:900px){.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.kpis.four{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:700px){.kpi{padding:14px}.kpi .v{font-size:25px}}

/* --- leaderboard list --- */
.lead{list-style:none;margin:0;padding:0}
.lead li{display:grid;grid-template-columns:26px minmax(0,1fr) auto;gap:10px;align-items:center;
  padding:9px 2px;border-bottom:1px solid var(--border-default);font-size:14px}
.lead li.empty-cell{display:block;text-align:center;padding:22px 10px;border-bottom:0}
.lead li:last-child{border-bottom:0}
.lead .r{font-family:var(--font-mono);font-size:12px;color:var(--text-muted);text-align:right}
.lead li:nth-child(1) .r{color:var(--gold)}
.lead li:nth-child(2) .r{color:var(--bronze)}
.lead li:nth-child(3) .r{color:var(--silver)}
.lead .n{font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lead .p{font-family:var(--font-mono);font-size:13px;font-weight:650;font-variant-numeric:tabular-nums}
.lead .av{width:30px;height:30px}
.lead li.me{background:var(--accent-soft);border-radius:8px;padding-left:8px;padding-right:8px}
.mine{margin-top:12px;padding-top:10px;border-top:1px solid var(--border-default)}
.mine .label{margin-bottom:6px}
.mine-list{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.mine-list li{display:flex;justify-content:space-between;gap:10px;font-size:12.5px;color:var(--text-muted)}
.mine-list li .mono{color:var(--text-default)}

/* --- agreement card --- */
.agree-wrap{margin-bottom:12px}
.agree{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:18px;align-items:center;
  background:var(--bg-surface);border-radius:var(--radius-card);box-shadow:var(--shadow-card);
  border-left:3px solid var(--accent);padding:16px 18px}
.agree h2{font-size:16px;margin:2px 0 4px}
.agree .agree-body{font-size:13px;color:var(--text-muted);max-width:74ch}
.agree .hint{margin-top:4px;max-width:74ch}
.agree .agree-actions{display:flex;gap:8px;flex:none}
.agree-row{display:flex;align-items:center;gap:8px;padding:8px 2px;border-bottom:1px solid var(--border-default);font-size:12.5px;color:var(--text-muted)}
@media (max-width:700px){.agree{grid-template-columns:1fr}.agree .agree-actions{justify-content:flex-start}}

/* --- misc --- */
.filters{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:14px}
.filters .field{gap:4px}
.filters select,.filters input{min-width:160px}
.empty{padding:24px 14px;text-align:center;color:var(--text-muted);font-size:13px}
.skel{display:inline-block;height:10px;border-radius:4px;background:var(--bg-active);animation:skel 1.4s ease infinite}
@keyframes skel{0%,100%{opacity:.55}50%{opacity:1}}
.foot{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:var(--text-muted);font-size:12px;margin-top:24px;padding-top:14px;border-top:1px solid var(--border-default)}
.saved{font-size:12px;color:var(--green);opacity:0;transition:opacity .2s}
.saved.on{opacity:1}
.sike{position:fixed;inset:0;z-index:100;display:grid;place-items:center;text-align:center;padding:24px;
  background:color-mix(in oklab,var(--bg-app) 94%,transparent);backdrop-filter:blur(4px)}
.sike b{display:block;font-size:clamp(56px,15vw,140px);line-height:.9;font-weight:800;letter-spacing:-.05em;color:var(--accent)}
.sike span{display:block;margin-top:14px;color:var(--text-default);font-size:18px}
@media (prefers-reduced-motion:reduce){*{animation:none !important;transition:none !important}}

/* --- mobile (xmas-notes admin patterns) --- */
@media (max-width:860px){
  .table-wrap{overflow-x:visible;background:transparent;box-shadow:none;border-radius:0}
  .panel.flush{overflow:visible;background:transparent;box-shadow:none;padding:0}
  .panel.flush>.table-wrap{background:transparent}
  table,tbody{display:block}
  thead{display:none}
  tbody tr{display:block;background:var(--bg-surface);border-radius:var(--radius-card);box-shadow:var(--shadow-card);
    padding:6px 14px;margin-bottom:10px}
  tbody tr:hover td{background:transparent}
  tbody td{display:grid;grid-template-columns:minmax(84px,auto) minmax(0,1fr);align-items:baseline;column-gap:12px;
    padding:7px 0;border-bottom:0;font-size:13.5px;text-align:left !important;white-space:normal !important}
  tbody td[data-label]:not([data-label=''])::before{content:attr(data-label);font-size:10.5px;font-weight:650;
    letter-spacing:.07em;text-transform:uppercase;color:var(--text-faint);padding-top:2px}
  tbody td[data-label='']{grid-template-columns:minmax(0,1fr)}
  tbody td.empty-cell{display:block;padding:16px 0 !important;text-align:center !important}
  tbody td.num{font-size:13.5px}
}
@media (max-width:700px){
  .page{padding-bottom:36px}
  .page-head{position:static;min-height:0;padding:12px 0 2px;margin-bottom:14px;background:transparent;
    backdrop-filter:none;-webkit-backdrop-filter:none;border-bottom:0}
  .page-head h1{font-size:20px}
  .page-head .actions{width:100%}
  .page-head .actions .btn{min-height:44px;flex:1 1 auto}
  .btn{min-height:44px}
  .btn.tiny{min-height:44px;padding:0 12px}
  .input,.field input,.field textarea,.field select{min-height:44px;font-size:16px;padding:9px 12px}
  textarea{min-height:96px}
  .field{font-size:13px}
  .panel{padding:14px}
  .panel.flush{padding:0}
  .filters{flex-direction:column;align-items:stretch}
  .filters .field{width:100%}
  .filters select,.filters input{min-width:0;width:100%;min-height:44px}
  .agree{grid-template-columns:1fr;padding:14px}
  .agree .agree-actions .btn{flex:1 1 auto}
  .split{gap:12px}
  .lead .n{font-size:13.5px}
  .lead .p{font-size:12.5px}
  .sw{width:46px;height:26px}
  .sw i::after{width:19px;height:19px;top:2px;left:2px}
  .sw input:checked+i::after{transform:translateX(20px)}
  .foot{font-size:12px}
}
`;

/**
 * Signed-in app chrome, copied from xmas-notes' admin shell: left sidebar on
 * desktop; on phones the sidebar dissolves into a brand row, account actions
 * and a sticky horizontally scrolling tab strip.
 */
export const SHELL_STYLES = `
.admin-shell{display:grid;grid-template-columns:232px minmax(0,1fr);min-height:100vh}
.sidebar{position:sticky;top:0;height:100vh;display:flex;flex-direction:column;gap:14px;
  padding:18px 12px;background:var(--bg-sheet);border-right:1px solid var(--border-default)}
.sidebar .brand{display:inline-flex;align-items:center;gap:10px;padding:4px 8px 8px;color:var(--text-default);
  font-family:var(--font-heading);font-weight:400;font-size:24px;letter-spacing:0;line-height:1}
.sidebar .brand:hover{color:var(--text-default);text-decoration:none}
.brand-emoji{width:28px;height:28px;object-fit:contain}
.sidebar-label{padding:0 10px;font-size:10.5px;font-weight:650;letter-spacing:.09em;text-transform:uppercase;color:var(--text-faint)}
.side-nav{display:flex;flex-direction:column;gap:4px}
.nav-group{display:flex;flex-direction:column;gap:2px}
.nav-group>summary{cursor:pointer;list-style:none;padding:6px 10px 3px;font-size:10.5px;font-weight:600;
  letter-spacing:.12em;text-transform:uppercase;color:var(--text-faint);display:flex;align-items:center;justify-content:space-between}
.nav-group>summary::-webkit-details-marker{display:none}
.nav-group>summary::after{content:'▾';font-size:11px;opacity:.7;transition:transform .15s ease}
.nav-group:not([open])>summary::after{transform:rotate(-90deg)}
.nav-item{display:flex;align-items:center;gap:9px;min-height:36px;padding:0 10px;border:0;border-radius:9px;
  background:transparent;color:var(--text-muted);font-weight:550;font-size:13.5px;text-align:left;cursor:pointer}
.nav-item:hover{background:var(--bg-hover);color:var(--text-default);text-decoration:none}
.nav-item.on{background:var(--bg-surface);color:var(--text-default);box-shadow:var(--shadow-raised)}
.nav-icon{width:18px;text-align:center;font-size:14px;flex:none}
.sidebar-foot{margin-top:auto;display:flex;flex-direction:column;gap:8px;padding:8px 4px 0}
.user-chip{display:flex;align-items:center;gap:9px;padding:8px 8px;border-radius:10px;background:var(--bg-surface);box-shadow:var(--shadow-raised)}
.avatar-dot{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--accent-soft);color:var(--accent);flex:none}
.user-name{font-weight:600;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:130px}
.user-role{font-size:11px;color:var(--text-faint);display:flex;align-items:center;gap:5px}
.sidebar-foot form{margin:0}
.admin-credit{text-align:center;font-size:11px;line-height:1.35;color:var(--text-faint)}
.admin-credit a{color:inherit}
.admin-credit a:hover{color:var(--text-default)}
.admin-main{min-width:0;padding:0 clamp(16px,3vw,34px) 56px}
.content{padding-top:0}
@media (max-width:860px){
  .admin-shell{grid-template-columns:1fr}
  .sidebar{position:static;height:auto;display:grid;grid-template-columns:minmax(0,1fr) auto;
    grid-template-areas:'brand foot' 'nav nav';align-items:center;gap:8px 10px;padding:10px 12px;
    border-right:0;border-bottom:1px solid var(--border-default)}
  .sidebar .brand{grid-area:brand;padding:2px 4px}
  .sidebar-label{display:none}
  .side-nav{grid-area:nav;flex-direction:row;flex-wrap:nowrap;gap:4px;overflow-x:auto;scrollbar-width:none;
    -webkit-overflow-scrolling:touch;padding-bottom:2px}
  .nav-group{display:contents}
  .nav-group>summary{display:none}
  .side-nav::-webkit-scrollbar{display:none}
  .nav-item{flex:0 0 auto;min-height:32px;padding:0 9px;font-size:12.5px;border-radius:999px}
  .sidebar-foot{grid-area:foot;margin:0;flex-direction:row;align-items:center;padding:0}
  .sidebar-foot .btn{width:auto}
  .user-chip{display:none}
  .admin-credit{display:none}
  .admin-main{padding:0 14px 40px}
}
@media (max-width:700px){
  .admin-shell{display:flex;flex-wrap:wrap}
  .sidebar{display:contents}
  .sidebar .brand{order:0;flex:1 1 auto;padding:12px 14px 2px}
  .sidebar-foot{order:1;margin:0;display:flex;flex-direction:row;align-items:center;gap:8px;padding:12px 14px 0}
  .sidebar-foot .btn{min-width:0;padding:0 12px;white-space:nowrap;min-height:44px}
  .side-nav{order:2;flex:1 1 100%;position:sticky;top:0;z-index:35;padding:6px 14px;
    background:var(--glass);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
    border-bottom:1px solid var(--border-default);gap:6px}
  .nav-item{min-height:44px;padding:0 14px;font-size:13.5px;border:1px solid var(--border-default);
    background:var(--bg-surface);box-shadow:var(--shadow-raised)}
  .nav-item.on{background:var(--accent-soft);color:var(--accent);border-color:color-mix(in oklab,var(--accent) 35%,transparent);box-shadow:none}
  .admin-main{order:3;flex:1 1 100%;padding:0 14px calc(40px + env(safe-area-inset-bottom))}
}
`;

export const CREDIT_LINKS = `
<a href="https://www.trulle123.se/" target="_blank" rel="noopener">logo by Trulle123</a>
<a href="https://hugs.gideon.zip/" target="_blank" rel="noopener">design from hugs.gideon.zip</a>
<a href="https://github.com/heygideon/hugs-bot" target="_blank" rel="noopener">heygideon/hugs-bot</a>
`;

export const CREDIT_LINE = `<span class="credit">logo by <a href="https://www.trulle123.se/" target="_blank" rel="noopener">Trulle123</a> · site design based on <a href="https://hugs.gideon.zip/" target="_blank" rel="noopener">hugs.gideon.zip</a> by Gideon</span>`;

export const ICON_COPY = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;
export const ICON_CHECK = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;
export const ICON_ARROW = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;

/** Escape a string for HTML text/attributes. */
export function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
