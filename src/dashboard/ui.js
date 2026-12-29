/**
 * Orbit's shared visual language, modelled on hugs.gideon.zip.
 *
 * Hugs-bot's site is a quiet, editorial layout: Crimson Pro for reading,
 * Platypi for headings, a paper-noise background, neutral greys and one rose
 * accent, with a thin border and a tall tab rail on the right. This module is
 * the single source of those tokens and primitives so every Orbit page
 * (landing, app, huddle page, recaps, admin tools, the old-host notice) speaks
 * the same language instead of each carrying its own palette.
 *
 * Credit: the layout, type scale and interaction patterns are lifted from
 * Gideon's hugs.gideon.zip, with thanks. https://hugs.gideon.zip/
 */

export const FONT_FACES = `
@font-face{font-family:'Crimson Pro';src:url('/assets/crimson-pro.woff2') format('woff2');font-weight:200 900;font-style:normal;font-display:swap}
@font-face{font-family:'Crimson Pro';src:url('/assets/crimson-pro-italic.woff2') format('woff2');font-weight:200 900;font-style:italic;font-display:swap}
@font-face{font-family:'Platypi';src:url('/assets/platypi.woff2') format('woff2');font-weight:300 800;font-style:normal;font-display:swap}
`;

export const TOKENS = `
:root{
  color-scheme:light dark;
  --font-body:'Crimson Pro',Georgia,'Times New Roman',serif;
  --font-heading:'Platypi',Georgia,'Times New Roman',serif;
  --font-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;

  --bg:#ffffff;--surface:#ffffff;--panel:#ffffff;--raised:#ffffff;--sunken:#fafafa;
  --bg-2:#fafafa;--hover:#f4f4f5;
  --ink:#171717;--text:#171717;--ink-2:#404040;--ink-3:#737373;--muted:#737373;--faint:#a3a3a3;
  --line:#e5e5e5;--line-2:#d4d4d4;--hair:#e5e5e5;--hair-strong:#d4d4d4;
  --accent:#e11d48;--accent-hover:#be123c;--accent-2:#be123c;--accent-bright:#e11d48;
  --accent-soft:#ffe4e6;--on-accent:#ffffff;--ctp-crust:#ffffff;
  --green:#15803d;--yellow:#a16207;--orange:#c2410c;--red:#be123c;--blue:#1d4ed8;
  --gold:#a16207;--bronze:#c2410c;--silver:#737373;
  --tint:rgba(225,29,72,.06);--tint-2:rgba(225,29,72,.1);--glow:rgba(225,29,72,.08);
  --ring:rgba(225,29,72,.28);--ring-strong:rgba(225,29,72,.5);
  --red-tint:#fff1f2;--red-ring:#fecdd3;
  --stage-top:#ffffff;--stage-bottom:#fafafa;--glass:rgba(255,255,255,.85);
  --lift:0 1px 2px rgba(0,0,0,.04);--shadow:rgba(0,0,0,.08);
  --r:10px;--r-sm:6px;--r-lg:14px;--radius:10px;--radius-lg:14px;
  --sans:var(--font-body);--mono:var(--font-mono);
  --ease:cubic-bezier(.87,0,.13,1);
}
@media (prefers-color-scheme:dark){
  :root{
    color-scheme:dark;
    --bg:#0a0a0a;--surface:#171717;--panel:#171717;--raised:#262626;--sunken:#111111;
    --bg-2:#111111;--hover:#1f1f1f;
    --ink:#f5f5f5;--text:#f5f5f5;--ink-2:#d4d4d4;--ink-3:#a3a3a3;--muted:#a3a3a3;--faint:#737373;
    --line:#262626;--line-2:#404040;--hair:#262626;--hair-strong:#404040;
    --accent:#fb7185;--accent-hover:#fda4af;--accent-2:#fda4af;--accent-bright:#fb7185;
    --accent-soft:#3f0d19;--on-accent:#0a0a0a;--ctp-crust:#0a0a0a;
    --green:#4ade80;--yellow:#facc15;--orange:#fb923c;--red:#fb7185;--blue:#60a5fa;
    --gold:#facc15;--bronze:#fb923c;--silver:#a3a3a3;
    --tint:rgba(251,113,133,.08);--tint-2:rgba(251,113,133,.14);--glow:rgba(251,113,133,.1);
    --ring:rgba(251,113,133,.35);--ring-strong:rgba(251,113,133,.6);
    --red-tint:#2a1115;--red-ring:#7f1d2d;
    --stage-top:#171717;--stage-bottom:#111111;--glass:rgba(10,10,10,.85);
    --lift:0 1px 2px rgba(0,0,0,.3);--shadow:rgba(0,0,0,.5);
  }
}
`;

export const BASE = `
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;background:var(--bg) url('/assets/noise.png') repeat;color-scheme:light dark}
body{margin:0;min-height:100vh;background:transparent;color:var(--text);font-family:var(--font-body);
  font-size:16px;line-height:1.5;font-weight:450;-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:var(--accent);text-decoration:none;text-underline-offset:2px}
a:hover{text-decoration:underline}
h1,h2,h3,h4{margin:0;font-family:var(--font-heading);font-weight:600;letter-spacing:-.025em;line-height:1.15}
p{margin:0}
button,input,select,textarea{font:inherit;color:inherit}
svg{display:block}
::selection{background:var(--accent-soft);color:var(--text)}
.hidden{display:none !important}
.mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums}
.muted{color:var(--muted)}
.small{font-size:13.5px}
.nowrap{white-space:nowrap}
.sub{color:var(--muted);font-size:13.5px}
.kicker{margin:0 0 8px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--accent);font-weight:600}
.label{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);font-weight:600}

/* buttons */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;padding:0 14px;
  border:1px solid transparent;border-radius:8px;background:var(--accent);color:var(--on-accent);
  font-family:var(--font-body);font-size:15px;font-weight:600;cursor:pointer;white-space:nowrap;
  box-shadow:0 1px 2px rgba(0,0,0,.06);transition:background .15s ease,border-color .15s ease,transform .1s ease}
.btn:hover{background:var(--accent-hover);text-decoration:none}
.btn:active{transform:scale(.98)}
.btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.btn.ghost{background:var(--panel);border-color:var(--line);color:var(--text);box-shadow:0 1px 2px rgba(0,0,0,.03)}
.btn.ghost:hover{background:var(--hover);border-color:var(--line-2)}
.btn.danger{background:transparent;border-color:var(--red);color:var(--red);box-shadow:none}
.btn.danger:hover{background:var(--red-tint)}
.btn.tiny{height:29px;padding:0 10px;font-size:13.5px;border-radius:7px}
.btn[disabled]{opacity:.5;cursor:not-allowed}
.linkish{background:none;border:0;padding:0;font:inherit;color:var(--accent);cursor:pointer}
.linkish:hover{text-decoration:underline}

/* inputs */
.field{display:grid;gap:6px}
.field label,.field>label{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);font-weight:600}
.input,.field input,.field textarea,.field select{width:100%;background:var(--panel);border:1px solid var(--line);
  border-radius:8px;padding:8px 10px;font-size:15px;color:var(--text);box-shadow:0 1px 2px rgba(0,0,0,.03)}
.input:focus,.field input:focus,.field textarea:focus,.field select:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px var(--tint)}
textarea{resize:vertical;min-height:96px;font-family:var(--mono);font-size:13px;line-height:1.5}
.hint{font-size:13px;color:var(--muted);line-height:1.45}

/* switches */
.sw{position:relative;display:inline-block;width:38px;height:22px;flex:none}
.sw input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer}
.sw i{position:absolute;inset:0;background:var(--sunken);border:1px solid var(--line-2);border-radius:99px;transition:background .12s}
.sw i::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--muted);transition:transform .12s,background .12s}
.sw input:checked+i{background:var(--accent-soft);border-color:var(--accent)}
.sw input:checked+i::after{transform:translateX(16px);background:var(--accent)}
.sw input:focus-visible+i{outline:2px solid var(--accent);outline-offset:2px}
@media (pointer:coarse){
  .btn{height:42px;padding:0 16px;font-size:15px}
  .btn.tiny{height:36px;padding:0 12px;font-size:13.5px}
  .sw{width:46px;height:26px}
  .sw i::after{width:19px;height:19px}
  .sw input:checked+i::after{transform:translateX(20px)}
}

/* tags / chips */
.tag{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border:1px solid var(--line);
  border-radius:6px;font-size:12px;font-weight:550;color:var(--muted);white-space:nowrap}
.tag.ok{color:var(--green);border-color:color-mix(in oklab,var(--green) 35%,transparent)}
.tag.warn{color:var(--yellow);border-color:color-mix(in oklab,var(--yellow) 40%,transparent)}
.tag.bad{color:var(--red);border-color:color-mix(in oklab,var(--red) 40%,transparent)}
.dot{width:6px;height:6px;border-radius:50%;background:var(--muted);flex:none}
.dot.on{background:var(--green)}
.dot.warn{background:var(--yellow)}
.chips{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.chip{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 7px;border:1px solid var(--line);
  border-radius:7px;font-size:13px;color:var(--ink-2);background:var(--panel)}
.chip img{width:17px;height:17px;border-radius:50%}
.chip button{background:none;border:0;color:var(--muted);cursor:pointer;padding:0 1px;font-size:13px}
.chip button:hover{color:var(--red)}

/* tables */
.table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
table{width:100%;border-collapse:collapse;font-size:15.5px}
thead th{text-align:left;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);
  font-weight:600;padding:8px 12px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
tbody td{padding:12px;border-bottom:1px solid var(--line);vertical-align:middle}
tbody tr:last-child td{border-bottom:0}
tbody tr:hover td{background:var(--hover)}
td.num,th.num{text-align:right;font-family:var(--font-mono);font-variant-numeric:tabular-nums;white-space:nowrap}
td.act{text-align:right;white-space:nowrap}
.empty-cell{text-align:center;color:var(--muted);padding:30px 12px !important}
.optin-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding-bottom:10px;
  margin-bottom:6px;border-bottom:1px solid var(--line)}
.stack{display:grid;gap:2px;min-width:0}
.stack .name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* avatars */
.av{width:30px;height:30px;border-radius:50%;background:var(--sunken);object-fit:cover;flex:none;
  display:inline-grid;place-items:center;font-size:11px;font-weight:600;color:var(--muted)}
.cell-person{display:flex;align-items:center;gap:10px;min-width:0}

/* layout */
.page{max-width:1120px;margin:0 auto;padding:0 0 48px}
.page-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:24px;flex-wrap:wrap}
.page-head h1{font-family:var(--font-heading);font-size:clamp(32px,4vw,42px);line-height:1.05;font-weight:600;letter-spacing:-.03em}
.page-head .desc{margin-top:8px;color:var(--muted);font-size:17px;max-width:70ch}
.page-head .actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.section{margin-bottom:28px}
.section-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
.section-head h2{font-family:var(--font-heading);font-size:20px;font-weight:600;letter-spacing:-.02em}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:16px 16px 10px;box-shadow:0 1px 2px rgba(0,0,0,.03)}
.panel.flush{padding:0;overflow:hidden}
.panel.flush table thead th:first-child,.panel.flush table tbody td:first-child{padding-left:18px}
.panel.flush table thead th:last-child,.panel.flush table tbody td:last-child{padding-right:18px}
.grid-2{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:20px;align-items:start}
@media (max-width:980px){.grid-2{grid-template-columns:1fr}}
.split{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:26px}
@media (max-width:900px){.split{grid-template-columns:1fr}}

/* kpis */
.kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border:1px solid var(--line);
  border-radius:14px;background:var(--panel);margin-bottom:24px;overflow:hidden}
.kpi{padding:16px 18px}
.kpi+.kpi{border-left:1px solid var(--line)}
.kpi .k{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);font-weight:600}
.kpi .v{font-family:var(--font-heading);font-size:28px;line-height:1.1;margin-top:7px;letter-spacing:-.03em;font-weight:600}
.kpi .h{font-size:13px;color:var(--muted);margin-top:3px}
.kpis.four{grid-template-columns:repeat(4,minmax(0,1fr))}
@media (max-width:820px){
  .kpis{grid-template-columns:repeat(3,1fr)}
  .kpis.four{grid-template-columns:repeat(2,1fr)}
  .kpis.four .kpi:nth-child(3){border-left:0}
  .kpis.four .kpi:nth-child(n+3){border-top:1px solid var(--line)}
  .kpi:nth-child(4){border-left:0;border-top:1px solid var(--line)}
  .kpi:nth-child(5){border-top:1px solid var(--line)}
  .kpi:nth-child(n+4){padding-top:16px}
}
@media (max-width:520px){
  .kpis{grid-template-columns:repeat(2,1fr)}
  .kpis .kpi:last-child:nth-child(odd){grid-column:1/-1;border-left:0}
  .kpi:nth-child(odd){border-left:0}
  .kpi:nth-child(3),.kpi:nth-child(4),.kpi:nth-child(5){border-top:1px solid var(--line)}
}

/* leaderboard rows */
.lead{list-style:none;margin:0;padding:0}
.lead li{display:grid;grid-template-columns:26px minmax(0,1fr) auto;gap:10px;align-items:center;
  min-height:54px;padding:6px 2px;border-bottom:1px solid var(--line)}
.lead li.empty-cell{display:block;text-align:center;padding:24px 10px;border-bottom:0}
.lead li:last-child{border-bottom:0}
.lead .r{font-family:var(--font-mono);font-size:13px;color:var(--muted);text-align:right}
.lead li:nth-child(1) .r{color:var(--yellow)}
.lead li:nth-child(2) .r{color:var(--orange)}
.lead li:nth-child(3) .r{color:var(--ink-2)}
.lead .n{font-size:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lead .p{font-family:var(--font-heading);font-size:19px;font-weight:600}
.lead .av{width:34px;height:34px}
.lead li.me{background:var(--tint)}
.mine{margin-top:14px;padding-top:12px;border-top:1px solid var(--line)}
.mine .label{margin-bottom:6px}
.mine-list{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.mine-list li{display:flex;justify-content:space-between;gap:10px;font-size:14.5px;color:var(--ink-2)}
.mine-list li .mono{color:var(--text)}

/* the one question */
.agree-wrap{margin-bottom:20px}
.agree{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:18px;align-items:center;
  border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:12px;
  background:var(--panel);padding:16px 18px;box-shadow:0 1px 2px rgba(0,0,0,.03)}
.agree h2{font-size:20px;margin:2px 0 4px}
.agree .agree-body{font-size:15px;color:var(--ink-2);max-width:74ch}
.agree .hint{margin-top:4px;max-width:74ch}
.agree .agree-actions{display:flex;gap:8px;flex:none}
.agree-row{display:flex;align-items:center;gap:8px;padding:8px 2px;border-bottom:1px solid var(--line);
  font-size:14px;color:var(--muted)}
@media (max-width:700px){.agree{grid-template-columns:1fr}.agree .agree-actions{justify-content:flex-start}}

/* misc */
.filters{display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap;margin-bottom:16px}
.filters .field{gap:4px}
.filters select,.filters input{min-width:160px}
.empty{padding:28px 16px;text-align:center;color:var(--muted);font-size:15px}
.skel{display:inline-block;height:12px;border-radius:5px;background:var(--raised);animation:skel 1.4s ease infinite}
@keyframes skel{0%,100%{opacity:.55}50%{opacity:1}}
.foot{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:var(--muted);font-size:13.5px;
  border-top:1px solid var(--line);margin-top:36px;padding-top:16px}
.saved{font-size:13px;color:var(--green);opacity:0;transition:opacity .2s}
.saved.on{opacity:1}
.sike{position:fixed;inset:0;z-index:100;display:grid;place-items:center;text-align:center;padding:24px;
  background:color-mix(in oklab,var(--bg) 94%,transparent);backdrop-filter:blur(4px)}
.sike b{display:block;font-family:var(--font-heading);font-size:clamp(56px,15vw,140px);line-height:.9;
  font-weight:700;letter-spacing:-.05em;color:var(--accent)}
.sike span{display:block;margin-top:14px;color:var(--ink-2);font-size:19px}
@media (prefers-reduced-motion:reduce){*{animation:none !important;transition:none !important}}
`;

/**
 * The shared shell: content on the left, a tall tab rail on the right with the
 * rose active bar, exactly like hugs.gideon.zip. On phones the rail folds into
 * a top brand row and a scrollable tab strip.
 */
export const SHELL_STYLES = `
.shell{display:grid;grid-template-columns:minmax(0,1fr) 16.5rem;max-width:1280px;margin:0 auto;min-height:100vh}
.main{grid-column:1;min-width:0;padding:3rem 2.5rem 3rem 3rem}
.side{grid-column:2;position:sticky;top:0;height:100vh;display:flex;flex-direction:column;
  margin:3rem 3rem 3rem 0;padding-left:1.5rem;border-left:1px solid var(--line)}
.side .brand{display:flex;align-items:center;gap:10px;color:var(--text);font-family:var(--font-heading);
  font-weight:600;font-size:20px;letter-spacing:-.02em;margin-bottom:1.1rem}
.side .brand:hover{text-decoration:none}
.side .brand .mark{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;color:var(--accent);
  border:1px solid var(--line);background:var(--panel)}
.side-nav{display:flex;flex-direction:column;gap:.65rem;flex:1}
.side .navlink{position:relative;display:block;font-family:var(--font-heading);font-size:1.32rem;line-height:1.2;
  letter-spacing:-.025em;color:var(--muted);font-weight:500;
  transition:color .3s var(--ease),font-weight .3s var(--ease)}
.side .navlink:hover{color:var(--text);text-decoration:none}
.side .navlink.on{color:var(--accent);font-weight:600}
.side .navlink.on::before{content:"";position:absolute;left:-1.56rem;top:.28rem;width:3px;height:1.5rem;
  border-radius:2px;background:var(--accent)}
.side-foot{display:flex;flex-direction:column;gap:10px;margin-top:1.5rem}
.side-foot .credit{font-size:13px;color:var(--muted);line-height:1.4}
.side-foot .credit a{color:inherit}
.side-foot .credit a:hover{color:var(--text)}
.account{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.account .state{display:inline-flex;align-items:center;gap:5px;font-size:11px;letter-spacing:.09em;
  text-transform:uppercase;color:var(--muted)}
.account .who{font-family:var(--font-mono);font-size:11px;color:var(--accent);text-transform:lowercase}
.account form{margin:0}
.side .account{align-items:flex-start;flex-direction:column;gap:6px}
.side .account .account-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.side .navlink.on::before{left:-1.56rem}
@media (min-width:1024px){
  .side-nav{gap:.9rem}
}
@media (max-width:1023px){
  .shell{display:block;max-width:none}
  .main{padding:1.25rem 1.25rem 3rem}
  .side{position:static;height:auto;margin:0;padding:12px 16px 0;border-left:0;
    display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 10px;align-items:center}
  .side .brand{margin:0;padding:2px 0;font-size:18px}
  .side .brand .mark{width:26px;height:26px;border-radius:7px}
  .side-nav{grid-column:1/-1;flex-direction:row;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;
    gap:1.15rem;padding:4px 0 10px;border-bottom:1px solid var(--line);font-size:1.4rem}
  .side-nav::-webkit-scrollbar{display:none}
  .side .navlink{flex:none;font-size:1.4rem;line-height:1.2}
  .side .navlink.on::before{display:none}
  .side-foot{margin:0;padding:0;align-items:flex-end;flex-direction:row;gap:8px}
  .side-foot .credit{display:none}
  .side .account{flex-direction:row;align-items:center;gap:8px}
  .side .account .who{display:none}
  .side .account .state{display:none}
}
`;

/** Shared footer credit links, for the rail and for standalone pages. */
export const CREDIT_LINKS = `
<a href="https://hugs.gideon.zip/" target="_blank" rel="noopener">design from hugs.gideon.zip</a>
<a href="https://github.com/heygideon/hugs-bot" target="_blank" rel="noopener">heygideon/hugs-bot</a>
`;

export const CREDIT_LINE = `<span class="credit">site design based on <a href="https://hugs.gideon.zip/" target="_blank" rel="noopener">hugs.gideon.zip</a> by Gideon</span>`;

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
