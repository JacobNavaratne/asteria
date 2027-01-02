/**
 * Asteria's shared visual language.
 *
 * The layout, tokens and components are adapted from Hack Club Spaces
 * (https://github.com/hackclub/spaces), Copyright (c) 2026 Hack Club, used
 * under the MIT License. See THIRD_PARTY_NOTICES.md for the full licence text.
 */

import {
  SPACES_BASE,
  SPACES_COMPONENTS,
  SPACES_CREDIT_LINE,
  SPACES_DASHBOARD_STYLES,
  SPACES_HEADER_STYLES,
  SPACES_LANDING_STYLES,
  SPACES_TOKENS,
} from './spaces-ui.js';

export { SPACES_CREDIT_LINE, SPACES_DASHBOARD_STYLES, SPACES_HEADER_STYLES, SPACES_LANDING_STYLES };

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
`;

/**
 * Theme choices in the order they appear on the Settings page. Kept on the
 * original account setting ids so existing accounts keep their choice.
 */
export const ORBIT_THEMES = [
  { id: 'gruvbox', name: 'Dark', desc: 'The Hack Club Spaces dark palette.' },
  { id: 'catboy', name: 'Catppuccin', desc: 'Mocha colours with the cat click sound.' },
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

export const TOKENS = SPACES_TOKENS;

const ASTERIA_COMPAT = `
.hidden{display:none !important}
.mono{font-family:var(--font-mono);font-variant-numeric:tabular-nums}
.muted{color:var(--ui-text-muted)}
.small{font-size:var(--font-size-sm)}
.nowrap{white-space:nowrap}
.sub{color:var(--ui-text-muted);font-size:var(--font-size-sm)}
.kicker{margin:0 0 6px;font-size:var(--font-size-2xs);font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--red)}
.label{font-size:var(--font-size-2xs);font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ui-text-muted)}

/* Asteria class aliases for the Spaces button family. */
.btn.ghost{background:transparent;border-color:var(--ui-border);color:var(--ui-text)}
.btn.ghost:hover:not(:disabled){background:var(--ui-hover);border-color:var(--ui-text-muted);color:var(--ui-text)}
.btn.danger{background:var(--btn-red);color:var(--on-red)}
.btn.danger:hover:not(:disabled){background:var(--btn-red-hover)}
.btn.tiny{min-height:30px;padding:0 12px;border-radius:var(--radius-md);font-size:var(--font-size-sm)}
.btn-block{width:100%}
.btn svg{flex-shrink:0}
.linkish{background:none;border:0;padding:0;font:inherit;color:var(--ui-accent);cursor:pointer;font-weight:700}
.linkish:hover{text-decoration:underline;color:var(--red)}
.btn-icon{width:var(--control-height);height:var(--control-height);padding:0;flex-shrink:0;color:var(--ui-text-muted)}
.btn-icon:hover:not(:disabled){background:var(--ui-hover);color:var(--ui-text)}
.btn-icon.btn-sm{width:30px;min-height:30px;height:30px;padding:0}
.btn .spinner{width:14px;height:14px}

.field{display:flex;flex-direction:column;gap:5px;font-weight:700;font-size:var(--font-size-sm)}
.field label,.field>label{font-size:var(--font-size-sm);font-weight:700;color:var(--ui-text);letter-spacing:0;text-transform:none}
.input,.field input,.field textarea,.field select{width:100%;min-height:var(--control-height);padding:8px 12px;border-radius:var(--radius-lg);
  border:2px solid var(--ui-border);background:var(--ui-surface);color:var(--ui-text);font-weight:400;outline:none;font-size:var(--font-size-base)}
.input:focus,.field input:focus,.field textarea:focus,.field select:focus{border-color:var(--ui-accent);
  outline:3px solid color-mix(in srgb,var(--ui-accent) 25%,transparent);outline-offset:0}
textarea{resize:vertical;min-height:84px;font-family:var(--font-mono);font-size:var(--font-size-sm);line-height:1.5}
.hint{font-size:var(--font-size-sm);color:var(--ui-text-muted);font-weight:400;line-height:1.45}

.sw{position:relative;display:inline-block;width:38px;height:22px;flex:none}
.sw input{position:absolute;inset:0;opacity:0;margin:0;cursor:pointer}
.sw i{position:absolute;inset:0;background:var(--ui-surface-alt);border:1px solid var(--ui-border);border-radius:99px;transition:background .12s}
.sw i::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--ui-text-muted);transition:transform .12s,background .12s}
.sw input:checked+i{background:color-mix(in srgb,var(--ui-accent) 24%,transparent);border-color:var(--ui-accent)}
.sw input:checked+i::after{transform:translateX(16px);background:var(--ui-accent)}
.sw input:focus-visible+i{outline:2px solid var(--ui-focus);outline-offset:2px}

.tag{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;border:0;
  font-size:var(--font-size-xs);font-weight:700;background:var(--ui-surface-alt);color:var(--ui-text-muted);white-space:nowrap}
.tag.ok{background:var(--green-soft);color:var(--ui-success)}
.tag.warn{background:var(--amber-soft);color:var(--ui-warning)}
.tag.bad{background:var(--crimson-soft);color:var(--ui-danger)}
.dot{width:7px;height:7px;border-radius:50%;background:var(--ui-text-muted);flex:none;display:inline-block}
.dot.on{background:var(--green);box-shadow:0 0 0 3px color-mix(in oklab,var(--green) 22%,transparent)}
.dot.warn{background:var(--orange)}
.chips{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.chip{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 7px;border:2px solid var(--smoke);
  border-radius:999px;font-size:var(--font-size-xs);color:var(--ui-text);background:var(--ui-surface)}
.chip img{width:18px;height:18px;border-radius:50%}
.chip button{background:none;border:0;color:var(--ui-text-muted);cursor:pointer;padding:0 1px;font-size:13px}
.chip button:hover{color:var(--red)}

.table-wrap{overflow-x:auto;border-radius:inherit;background:transparent;-webkit-overflow-scrolling:touch}
.panel.flush>.table-wrap{box-shadow:none;border-radius:0;background:transparent}
table{width:100%;border-collapse:collapse;background:transparent;font-size:var(--font-size-base)}
thead th{text-align:left;padding:10px 12px;font-size:var(--font-size-xs);letter-spacing:.06em;text-transform:uppercase;
  color:var(--ui-text-muted);font-weight:700;border-bottom:1px solid var(--ui-border-soft);white-space:nowrap}
tbody td{padding:10px 12px;border-bottom:1px solid var(--ui-border-soft);vertical-align:middle}
tbody tr:last-child td{border-bottom:0}
tbody tr:hover td{background:var(--ui-hover)}
td.num,th.num{text-align:right;font-family:var(--font-mono);font-variant-numeric:tabular-nums;white-space:nowrap}
td.act{text-align:right;white-space:nowrap}
.empty-cell{text-align:center;color:var(--ui-text-muted);padding:26px 12px !important}
.optin-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding-bottom:10px;
  margin-bottom:6px;border-bottom:1px solid var(--ui-border-soft)}
.stack{display:grid;gap:2px;min-width:0}
.stack .name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

.av{width:30px;height:30px;border-radius:50%;background:var(--ui-surface-alt);object-fit:cover;flex:none;
  display:inline-grid;place-items:center;font-size:11px;font-weight:700;color:var(--ui-text-muted)}
.cell-person{display:flex;align-items:center;gap:10px;min-width:0}

.page{width:100%;max-width:calc(var(--page-width) + 2 * var(--page-gutter));margin:0 auto;padding:var(--space-8) var(--page-gutter) 48px}
.page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;
  margin-bottom:24px;padding-bottom:16px;border-bottom:1px solid var(--ui-border-soft)}
.page-head h1{font-size:var(--font-size-4xl);font-weight:700;line-height:1.15;color:var(--black)}
.page-head .desc{margin-top:4px;color:var(--ui-text-muted);font-size:var(--font-size-md);max-width:70ch}
.page-head .actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.section{margin-bottom:24px}
.section-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
.section-head h2{margin:0;font-size:var(--font-size-xl);font-weight:700;color:var(--black)}
.panel{background:var(--ui-panel);border:2px solid var(--smoke);border-radius:var(--radius-xl);padding:18px 20px}
.panel.flush{padding:0;overflow:hidden}
.panel.flush table thead th:first-child,.panel.flush table tbody td:first-child{padding-left:18px}
.panel.flush table thead th:last-child,.panel.flush table tbody td:last-child{padding-right:18px}
.grid-2{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:16px;align-items:start}
.split{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:16px}
@media (max-width:820px){.grid-2,.split{grid-template-columns:1fr}}

.kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:16px}
.kpi{background:var(--ui-panel);border:2px solid var(--smoke);border-radius:var(--radius-xl);padding:16px 18px}
.kpi .k{font-size:var(--font-size-sm);color:var(--ui-text-muted);font-weight:700}
.kpi .v{margin-top:6px;font-size:32px;line-height:1.1;font-weight:700;color:var(--black);font-variant-numeric:tabular-nums}
.kpi .h{margin-top:6px;font-size:var(--font-size-xs);color:var(--ui-text-muted)}
.kpis.four{grid-template-columns:repeat(4,minmax(0,1fr))}
@media (max-width:900px){.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.kpis.four{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:700px){.kpi{padding:14px}.kpi .v{font-size:25px}}

.lead{list-style:none;margin:0;padding:0}
.lead li{display:grid;grid-template-columns:26px minmax(0,1fr) auto;gap:10px;align-items:center;
  padding:9px 2px;border-bottom:1px solid var(--ui-border-soft);font-size:var(--font-size-md)}
.lead li.empty-cell{display:block;text-align:center;padding:22px 10px;border-bottom:0}
.lead li:last-child{border-bottom:0}
.lead .r{font-family:var(--font-mono);font-size:var(--font-size-xs);color:var(--ui-text-muted);text-align:right}
.lead li:nth-child(1) .r{color:var(--yellow)}
.lead li:nth-child(2) .r{color:var(--orange)}
.lead li:nth-child(3) .r{color:var(--muted)}
.lead .n{font-size:var(--font-size-md);font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lead .p{font-family:var(--font-mono);font-size:var(--font-size-sm);font-weight:700;font-variant-numeric:tabular-nums}
.lead .av{width:30px;height:30px}
.lead li.me{background:var(--accent-soft);border-radius:8px;padding-left:8px;padding-right:8px}
.mine{margin-top:12px;padding-top:10px;border-top:1px solid var(--ui-border-soft)}
.mine .label{margin-bottom:6px}
.mine-list{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.mine-list li{display:flex;justify-content:space-between;gap:10px;font-size:var(--font-size-sm);color:var(--ui-text-muted)}
.mine-list li .mono{color:var(--ui-text)}

.agree-wrap{margin-bottom:16px}
.agree{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:18px;align-items:center;
  background:var(--ui-panel);border:2px solid var(--smoke);border-radius:var(--radius-xl);padding:16px 18px}
.agree h2{font-size:var(--font-size-lg);margin:2px 0 4px}
.agree .agree-body{font-size:var(--font-size-sm);color:var(--ui-text-muted);max-width:74ch}
.agree .hint{margin-top:4px;max-width:74ch}
.agree .agree-actions{display:flex;gap:8px;flex:none}
.agree-row{display:flex;align-items:center;gap:8px;padding:8px 2px;border-bottom:1px solid var(--ui-border-soft);font-size:var(--font-size-sm);color:var(--ui-text-muted)}
@media (max-width:700px){.agree{grid-template-columns:1fr}.agree .agree-actions{justify-content:flex-start}}

.filters{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:16px}
.filters .field{gap:4px}
.filters select,.filters input{min-width:160px}
.empty{padding:24px 14px;text-align:center;color:var(--ui-text-muted);font-size:var(--font-size-sm)}
.skel{display:inline-block;height:10px;border-radius:4px;background:var(--ui-surface-alt);animation:skel 1.4s ease infinite}
@keyframes skel{0%,100%{opacity:.55}50%{opacity:1}}
.foot{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:var(--ui-text-muted);font-size:var(--font-size-sm);margin-top:24px;padding-top:14px;border-top:1px solid var(--ui-border-soft)}
.saved{font-size:var(--font-size-sm);color:var(--ui-success);opacity:0;transition:opacity .2s}
.saved.on{opacity:1}
@media (prefers-reduced-motion:reduce){*{animation:none !important;transition:none !important}}

@media (max-width:860px){
  .table-wrap{overflow-x:visible;background:transparent;box-shadow:none;border-radius:0}
  .panel.flush{overflow:visible;background:transparent;border:0;box-shadow:none;padding:0}
  .panel.flush>.table-wrap{background:transparent}
  table,tbody{display:block}
  thead{display:none}
  tbody tr{display:block;background:var(--ui-panel);border:2px solid var(--smoke);border-radius:var(--radius-xl);
    padding:6px 14px;margin-bottom:10px}
  tbody tr:hover td{background:transparent}
  tbody td{display:grid;grid-template-columns:minmax(84px,auto) minmax(0,1fr);align-items:baseline;column-gap:12px;
    padding:7px 0;border-bottom:0;font-size:var(--font-size-md);text-align:left !important;white-space:normal !important}
  tbody td[data-label]:not([data-label=''])::before{content:attr(data-label);font-size:var(--font-size-2xs);font-weight:700;
    letter-spacing:.07em;text-transform:uppercase;color:var(--ui-text-muted);padding-top:2px}
  tbody td[data-label='']{grid-template-columns:minmax(0,1fr)}
  tbody td.empty-cell{display:block;padding:16px 0 !important;text-align:center !important}
  tbody td.num{font-size:var(--font-size-md)}
}
@media (max-width:700px){
  .page{padding:20px var(--page-gutter) 36px}
  .page-head{min-height:0;padding:12px 0 2px;margin-bottom:14px;border-bottom:0}
  .page-head h1{font-size:var(--font-size-3xl)}
  .page-head .actions{width:100%}
  .page-head .actions .btn{min-height:44px;flex:1 1 auto}
  .btn{min-height:44px}
  .btn.tiny{min-height:44px;padding:0 12px}
  .input,.field input,.field textarea,.field select{min-height:44px;font-size:16px;padding:9px 12px}
  textarea{min-height:96px}
  .field{font-size:var(--font-size-sm)}
  .panel{padding:14px}
  .panel.flush{padding:0}
  .filters{flex-direction:column;align-items:stretch}
  .filters .field{width:100%}
  .filters select,.filters input{min-width:0;width:100%;min-height:44px}
  .agree{grid-template-columns:1fr;padding:14px}
  .agree .agree-actions .btn{flex:1 1 auto}
  .split{gap:12px}
  .lead .n{font-size:var(--font-size-md)}
  .lead .p{font-size:var(--font-size-sm)}
  .sw{width:46px;height:26px}
  .sw i::after{width:19px;height:19px;top:2px;left:2px}
  .sw input:checked+i::after{transform:translateX(20px)}
  .foot{font-size:var(--font-size-sm)}
}
`;

export const BASE = SPACES_BASE + SPACES_COMPONENTS + ASTERIA_COMPAT;

/**
 * Legacy admin shell styles, kept for the admin huddle timeline pages which
 * still use the older sidebar layout.
 */
export const SHELL_STYLES = `${SPACES_HEADER_STYLES}
.admin-shell{display:grid;grid-template-columns:232px minmax(0,1fr);min-height:100vh}
.sidebar{position:sticky;top:0;height:100vh;display:flex;flex-direction:column;gap:14px;
  padding:18px 12px;background:var(--bg-sheet);border-right:1px solid var(--border-default)}
.sidebar .brand{display:inline-flex;align-items:center;gap:10px;padding:4px 8px 8px;color:var(--text-default);
  font-weight:700;font-size:24px;letter-spacing:0;line-height:1}
.sidebar .brand:hover{color:var(--text-default);text-decoration:none}
.brand-emoji{width:28px;height:28px;object-fit:contain}
.sidebar-label{padding:0 10px;font-size:10.5px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--text-faint)}
.side-nav{display:flex;flex-direction:column;gap:4px}
.nav-group{display:flex;flex-direction:column;gap:2px}
.nav-group>summary{cursor:pointer;list-style:none;padding:6px 10px 3px;font-size:10.5px;font-weight:700;
  letter-spacing:.12em;text-transform:uppercase;color:var(--text-faint);display:flex;align-items:center;justify-content:space-between}
.nav-group>summary::-webkit-details-marker{display:none}
.nav-group>summary::after{content:'▾';font-size:11px;opacity:.7;transition:transform .15s ease}
.nav-group:not([open])>summary::after{transform:rotate(-90deg)}
.nav-item{display:flex;align-items:center;gap:9px;min-height:36px;padding:0 10px;border:0;border-radius:9px;
  background:transparent;color:var(--text-muted);font-weight:700;font-size:13.5px;text-align:left;cursor:pointer}
.nav-item:hover{background:var(--bg-hover);color:var(--text-default);text-decoration:none}
.nav-item.on{background:var(--bg-surface);color:var(--text-default);box-shadow:var(--shadow-raised)}
.nav-icon{width:18px;text-align:center;font-size:14px;flex:none}
.sidebar-foot{margin-top:auto;display:flex;flex-direction:column;gap:8px;padding:8px 4px 0}
.user-chip{display:flex;align-items:center;gap:9px;padding:8px 8px;border-radius:10px;background:var(--bg-surface);box-shadow:var(--shadow-raised)}
.avatar-dot{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--accent-soft);color:var(--accent);flex:none}
.user-name{font-weight:700;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:130px}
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
<a href="https://github.com/hackclub/spaces" target="_blank" rel="noopener">UI adapted from Hack Club Spaces (MIT)</a>
`;

export const CREDIT_LINE = `<span class="credit">logo by <a href="https://www.trulle123.se/" target="_blank" rel="noopener">Trulle123</a> · design base <a href="https://hugs.gideon.zip/" target="_blank" rel="noopener">hugs.gideon.zip</a> · UI adapted from <a href="https://github.com/hackclub/spaces" target="_blank" rel="noopener">Hack Club Spaces</a> by Hack Club, MIT License</span>`;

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
