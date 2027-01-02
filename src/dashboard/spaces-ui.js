/**
 * UI styles adapted from Hack Club Spaces (https://github.com/hackclub/spaces).
 * Copyright (c) 2026 Hack Club. Licensed under the MIT License.
 * The full license text is in THIRD_PARTY_NOTICES.md.
 * Modified for Asteria: tokens, colours and components are tuned for Asteria's pages.
 */

export const SPACES_TOKENS = `
:root {
  --font-sans: 'Phantom Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --font-mono: ui-monospace, 'SF Mono', 'Roboto Mono', Menlo, Consolas, monospace;
  --font-size-2xs: 11px;
  --font-size-xs: 12px;
  --font-size-sm: 13px;
  --font-size-md: 14px;
  --font-size-base: 15px;
  --font-size-lg: 16px;
  --font-size-xl: 18px;
  --font-size-2xl: 20px;
  --font-size-3xl: 24px;
  --font-size-4xl: 28px;
  --font-size-5xl: 36px;
  --font-size-6xl: 40px;
  --font-size-7xl: 56px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 10px;
  --radius-xl: 12px;
  --radius-full: 999px;
  --control-height: 40px;
  --page-width: 1200px;
  --page-gutter: 32px;
  --shadow-popover: 0 12px 32px rgba(0, 0, 0, 0.16);
  --shadow-dialog: 0 24px 64px rgba(0, 0, 0, 0.3);
}
:root,
[data-theme='gruvbox'] {
  color-scheme: dark;
  --ui-surface: var(--white);
  --ui-panel: var(--white);
  --ui-text-secondary: color-mix(in srgb, var(--black) 45%, var(--muted));
  --ui-surface-alt: color-mix(in srgb, var(--smoke) 45%, transparent);
  --ui-hover: color-mix(in srgb, var(--muted) 10%, transparent);
  --ui-border: color-mix(in srgb, var(--muted) 40%, transparent);
  --ui-border-soft: color-mix(in srgb, var(--muted) 20%, transparent);
  --ui-text: var(--black);
  --ui-text-muted: var(--muted);
  --ui-accent: var(--blue);
  --ui-focus: var(--ui-accent);
  --ui-chart: var(--blue);
  --ui-success: color-mix(in srgb, var(--green) 70%, var(--black));
  --ui-warning: color-mix(in srgb, var(--orange) 75%, var(--black));
  --ui-danger: color-mix(in srgb, var(--red) 85%, var(--black));
  --ui-on-accent: var(--on-blue);
  --ui-inverse-surface: var(--darker);
  --ui-inverse-raised: var(--dark);
  --ui-inverse-border: var(--darkless);
  --btn-red: var(--red);
  --btn-red-hover: color-mix(in srgb, var(--btn-red) 88%, var(--black));
  --on-red: var(--white);
  --btn-blue: var(--blue);
  --btn-blue-hover: color-mix(in srgb, var(--btn-blue) 88%, var(--black));
  --on-blue: var(--white);
  --btn-green: var(--green);
  --btn-green-hover: color-mix(in srgb, var(--btn-green) 88%, var(--black));
  --on-green: var(--white);
  --btn-orange: var(--orange);
  --btn-orange-hover: color-mix(in srgb, var(--btn-orange) 88%, var(--black));
  --on-orange: var(--white);
  --btn-purple: var(--purple);
  --on-purple: var(--white);
  --red: #ff4060;
  --orange: #ff9c47;
  --yellow: #f9d423;
  --green: #3ae6b6;
  --cyan: #6bd0ee;
  --blue: #5098ea;
  --purple: #b643e6;
  --muted: #9aa2b0;
  --darker: #f9fafc;
  --dark: #e0e6ed;
  --darkless: #c0c6cd;
  --black: #ffffff;
  --steel: #e0e6ed;
  --slate: #c0c6cd;
  --smoke: #2a2a2f;
  --snow: #1a1a1f;
  --white: #0f0f14;
  --ui-text-muted: var(--muted);
  --ui-success: color-mix(in srgb, var(--green) 70%, var(--black));
  --ui-warning: color-mix(in srgb, var(--orange) 75%, var(--black));
  --ui-danger: color-mix(in srgb, var(--red) 85%, var(--black));
  --btn-green-hover: color-mix(in srgb, var(--btn-green) 88%, var(--black));
  --on-green: var(--white);
  --on-blue: var(--white);
  --on-red: var(--white);
}
[data-theme='catboy'] {
  color-scheme: dark;
  --red: #f38ba8;
  --orange: #fab387;
  --yellow: #f9e2af;
  --green: #a6e3a1;
  --cyan: #94e2d5;
  --blue: #89b4fa;
  --purple: #cba6f7;
  --muted: #7f849c;
  --darker: #f5e0dc;
  --dark: #cdd6f4;
  --darkless: #bac2de;
  --black: #cdd6f4;
  --steel: #a6adc8;
  --slate: #9399b2;
  --smoke: #45475a;
  --snow: #181825;
  --white: #11111b;
  --ui-text-muted: color-mix(in srgb, var(--black) 22%, var(--muted));
  --ui-accent: var(--blue);
  --btn-red: var(--red);
  --on-red: var(--white);
  --btn-blue: var(--blue);
  --on-blue: var(--white);
  --btn-green: var(--green);
  --on-green: var(--white);
}
:root,
[data-theme='gruvbox'],
[data-theme='catboy'] {
  --bg-app: var(--snow);
  --bg: var(--snow);
  --bg-sheet: var(--white);
  --surface: var(--white);
  --bg-surface: var(--white);
  --panel: var(--white);
  --raised: var(--smoke);
  --sunken: color-mix(in srgb, var(--smoke) 60%, var(--white));
  --bg-2: var(--smoke);
  --hover: var(--ui-hover);
  --bg-hover: var(--ui-hover);
  --bg-active: color-mix(in srgb, var(--muted) 18%, transparent);
  --text-default: var(--black);
  --text: var(--black);
  --ink: var(--black);
  --ink-2: var(--slate);
  --ink-3: var(--darkless);
  --ink-dim: var(--darkless);
  --ink-faint: var(--muted);
  --text-muted: var(--muted);
  --text-faint: color-mix(in srgb, var(--muted) 75%, transparent);
  --line: var(--ui-border-soft);
  --line-2: var(--ui-border);
  --hair: var(--ui-border-soft);
  --hair-strong: var(--ui-border);
  --border-default: var(--ui-border);
  --border-strong: color-mix(in srgb, var(--muted) 60%, transparent);
  --accent: var(--ui-accent);
  --accent-hover: var(--red);
  --accent-2: var(--orange);
  --accent-bright: var(--blue);
  --accent-soft: color-mix(in srgb, var(--ui-accent) 18%, transparent);
  --accent-contrast: var(--white);
  --on-accent: var(--on-blue);
  --ctp-crust: var(--white);
  --crimson: var(--red);
  --crimson-soft: color-mix(in srgb, var(--red) 14%, transparent);
  --gold: var(--yellow);
  --gold-soft: color-mix(in srgb, var(--yellow) 16%, transparent);
  --bronze: var(--orange);
  --silver: var(--muted);
  --green-soft: color-mix(in srgb, var(--green) 14%, transparent);
  --amber: var(--orange);
  --amber-soft: color-mix(in srgb, var(--orange) 14%, transparent);
  --blue-soft: color-mix(in srgb, var(--blue) 16%, transparent);
  --tint: color-mix(in srgb, var(--ui-accent) 8%, transparent);
  --tint-2: color-mix(in srgb, var(--ui-accent) 14%, transparent);
  --glow: color-mix(in srgb, var(--ui-accent) 10%, transparent);
  --ring: color-mix(in srgb, var(--ui-accent) 40%, transparent);
  --ring-strong: color-mix(in srgb, var(--ui-accent) 65%, transparent);
  --red-tint: color-mix(in srgb, var(--red) 12%, transparent);
  --red-ring: color-mix(in srgb, var(--red) 45%, transparent);
  --stage-top: var(--smoke);
  --stage-bottom: var(--white);
  --lift: 0 0 0 1px var(--ui-border-soft), 0 2px 6px rgba(0, 0, 0, 0.24);
  --lift-hover: 0 0 0 1px var(--ui-border), 0 6px 16px rgba(0, 0, 0, 0.3);
  --shadow: rgba(0, 0, 0, 0.4);
  --shadow-raised: 0 0 0 1px var(--ui-border-soft), 0 2px 6px rgba(0, 0, 0, 0.22);
  --shadow-glass: 0 0 0 1px var(--ui-border-soft), 0 24px 48px -24px rgba(0, 0, 0, 0.7);
  --shadow-card: 0 0 0 2px var(--smoke);
  --glass: color-mix(in srgb, var(--snow) 88%, transparent);
  --radius-control: 10px;
  --radius-card: 12px;
  --radius-panel: 12px;
  --hc-radius-card: 12px;
  --hc-radius-pill: 999px;
  --r: 10px;
  --r-sm: 6px;
  --r-lg: 12px;
  --sans: var(--font-sans);
  --mono: var(--font-mono);
  --ease: cubic-bezier(0.25, 0.46, 0.45, 0.94);
  --hc-font-sans: var(--font-sans);
  --hc-font-display: var(--font-sans);
  --hc-font-mono: var(--font-mono);
  --hc-yellow: var(--yellow);
  --font-body: var(--font-sans);
  --font-heading: var(--font-sans);
  --hc-ease-playful: cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
@media (max-width: 768px) {
  :root { --page-gutter: 16px; }
}
`;
export const SPACES_BASE = `@font-face {
  font-family: 'Phantom Sans';
  src:
    url('https://assets.hackclub.com/fonts/Phantom_Sans_0.7/Regular.woff2') format('woff2'),
    url('https://assets.hackclub.com/fonts/Phantom_Sans_0.7/Regular.woff') format('woff');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}

@font-face {
  font-family: 'Phantom Sans';
  src:
    url('https://assets.hackclub.com/fonts/Phantom_Sans_0.7/Italic.woff2') format('woff2'),
    url('https://assets.hackclub.com/fonts/Phantom_Sans_0.7/Italic.woff') format('woff');
  font-weight: 400;
  font-style: italic;
  font-display: swap;
}

@font-face {
  font-family: 'Phantom Sans';
  src:
    url('https://assets.hackclub.com/fonts/Phantom_Sans_0.7/Bold.woff2') format('woff2'),
    url('https://assets.hackclub.com/fonts/Phantom_Sans_0.7/Bold.woff') format('woff');
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}

@layer base {
  :root {
    font-family: var(--font-sans);
    font-size: var(--font-size-lg);
    line-height: 1.5;
    font-weight: 400;
    color: var(--black);
    background-color: var(--snow);
    font-synthesis: none;
    text-rendering: optimizeLegibility;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    -webkit-text-size-adjust: 100%;
  }

  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    min-width: 320px;
    min-height: 100vh;
  }

  #app {
    width: 100%;
    min-height: 100vh;
  }

  a {
    color: var(--ui-accent);
    text-decoration: none;
    transition: color 0.125s ease-in-out;
  }

  a:hover {
    color: var(--red);
  }

  :where(a, button, summary, [tabindex]):focus-visible {
    outline: 2px solid var(--ui-focus);
    outline-offset: 2px;
  }

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    font-weight: bold;
    line-height: 1.2;
  }

  button,
  input,
  textarea,
  select {
    font-family: 'Phantom Sans', sans-serif;
  }

  :where(
    input:not([type='checkbox'], [type='radio'], [type='range'], [type='file'], [type='color']),
    select,
    textarea
  ) {
    min-height: var(--control-height);
    padding: 0 12px;
    border: 2px solid var(--ui-border);
    border-radius: var(--radius-lg);
    background-color: var(--ui-surface);
    color: var(--ui-text);
    font-size: var(--font-size-base);
    transition: border-color 0.15s ease-in-out;
  }

  :where(textarea) {
    padding: 8px 12px;
  }

  :where(select) {
    cursor: pointer;
  }

  :where(option) {
    background-color: var(--ui-panel);
    color: var(--ui-text);
  }

  @supports (appearance: base-select) {
    :where(select),
    ::picker(select) {
      appearance: base-select;
    }

    :where(select) {
      align-items: center;
      gap: 8px;
    }

    :where(select)::picker-icon {
      content: '';
      width: 14px;
      height: 14px;
      background: var(--ui-text-secondary);
      mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")
        center / contain no-repeat;
      transition: rotate 0.15s ease-out;
    }

    :where(select):open::picker-icon {
      rotate: 180deg;
    }

    ::picker(select) {
      margin-top: 6px;
      padding: 6px;
      border: 1px solid var(--ui-border-soft);
      border-radius: 12px;
      background: var(--ui-panel);
      color: var(--ui-text);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.16);
    }

    :where(option) {
      gap: 8px;
      padding: 8px 10px;
      border-radius: 8px;
      background: transparent;
      font-weight: bold;
      cursor: pointer;
    }

    :where(option):hover,
    :where(option):focus-visible {
      background: var(--ui-hover);
      outline: none;
    }

    :where(option)::checkmark {
      color: var(--ui-accent);
    }
  }

  :where(input, select, textarea):hover:not(:disabled, :focus) {
    border-color: var(--ui-text-muted);
  }

  :where(input:not([type='checkbox'], [type='radio'], [type='range']), select, textarea):focus {
    border-color: var(--ui-accent);
    outline: 3px solid color-mix(in srgb, var(--ui-accent) 25%, transparent);
    outline-offset: 0;
  }

  :where(input, textarea)::placeholder {
    color: var(--ui-text-muted);
    opacity: 1;
  }

  :where(input, select, textarea):disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
    border: 0;
  }

  [data-theme='darkGradient'] body {
    background: var(--dark-gradient);
    background-size: 400% 400%;
    animation: gradientShift 15s ease infinite;
  }

  [data-theme='lgbtq'] body {
    background: var(--rainbow-glows);
    background-attachment: fixed;
  }

  [data-theme='lgbtq'] body::before {
    content: '';
    position: fixed;
    inset: 0 0 auto 0;
    height: 4px;
    z-index: 2000;
    pointer-events: none;
    background: var(--rainbow-band);
  }

  [data-theme='sunset'] body {
    background: var(--sunset-glow);
    background-attachment: fixed;
  }

  @keyframes gradientShift {
    0%,
    100% {
      background-position: 0% 50%;
    }
    50% {
      background-position: 100% 50%;
    }
  }
}

[data-theme='lgbtq'] .auth-container {
  background: transparent !important;
}

[data-theme='lgbtq'] .space-card:not(.list-mode),
[data-theme='lgbtq'] .spaces-grid.list-view {
  background: rgba(15, 10, 21, 0.7) !important;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

[data-theme='lgbtq'] .auth-form-panel {
  background: rgba(21, 15, 28, 0.82) !important;
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
}
`;
export const SPACES_COMPONENTS = `@layer components {
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: var(--control-height);
    padding: 0 18px;
    border: 2px solid transparent;
    border-radius: var(--radius-lg);
    background: transparent;
    color: var(--ui-text);
    font-family: inherit;
    font-size: var(--font-size-base);
    font-weight: bold;
    line-height: 1.2;
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
    transition:
      background 0.15s ease-in-out,
      border-color 0.15s ease-in-out,
      color 0.15s ease-in-out,
      transform 0.1s ease-in-out;
    -webkit-tap-highlight-color: transparent;
  }

  .btn:active:not(:disabled) {
    transform: translateY(1px);
  }

  .btn:focus-visible {
    outline: 2px solid var(--ui-focus);
    outline-offset: 2px;
  }

  .btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .btn svg {
    flex-shrink: 0;
  }

  .btn-primary,
  .btn-danger {
    background: var(--btn-red);
    color: var(--on-red);
  }

  .btn-primary:hover:not(:disabled),
  .btn-danger:hover:not(:disabled) {
    background: var(--btn-red-hover);
  }

  .btn-accent {
    background: var(--btn-blue);
    color: var(--on-blue);
  }

  .btn-accent:hover:not(:disabled) {
    background: var(--btn-blue-hover);
  }

  .btn-success {
    background: var(--btn-green);
    color: var(--on-green);
  }

  .btn-success:hover:not(:disabled) {
    background: var(--btn-green-hover);
  }

  .btn-warning {
    background: var(--btn-orange);
    color: var(--on-orange);
  }

  .btn-warning:hover:not(:disabled) {
    background: var(--btn-orange-hover);
  }

  .btn-secondary {
    border-color: var(--ui-border);
  }

  .btn-secondary:hover:not(:disabled) {
    border-color: var(--ui-text-muted);
    background: var(--ui-hover);
  }

  .btn-quiet,
  .btn-quiet-danger {
    padding: 0 12px;
  }

  .btn-quiet {
    color: var(--ui-text-muted);
  }

  .btn-quiet:hover:not(:disabled) {
    background: var(--ui-hover);
    color: var(--ui-text);
  }

  .btn-link {
    padding: 0 12px;
    color: var(--ui-accent);
  }

  .btn-link:hover:not(:disabled) {
    background: var(--ui-hover);
  }

  .btn-quiet-danger {
    color: var(--ui-danger);
  }

  .btn-quiet-danger:hover:not(:disabled) {
    background: color-mix(in srgb, var(--red) 10%, transparent);
  }

  .btn-sm {
    min-height: 32px;
    padding: 0 12px;
    border-radius: var(--radius-md);
    font-size: var(--font-size-md);
  }

  .btn-lg {
    gap: 10px;
    min-height: 48px;
    padding: 0 24px;
    font-size: var(--font-size-lg);
  }

  .btn-block {
    width: 100%;
  }

  .btn-icon {
    width: var(--control-height);
    height: var(--control-height);
    padding: 0;
    flex-shrink: 0;
    color: var(--ui-text-muted);
  }

  .btn-icon:hover:not(:disabled) {
    background: var(--ui-hover);
    color: var(--ui-text);
  }

  .btn-icon.btn-sm {
    width: 30px;
    min-height: 30px;
    height: 30px;
    padding: 0;
  }

  .link-button {
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: none;
    color: var(--btn-red);
    font: inherit;
    font-weight: bold;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
    transition: color 0.125s ease-in-out;
  }

  .link-button:hover {
    color: var(--btn-red-hover);
  }

  .link-button:focus-visible {
    outline: 2px solid var(--ui-focus);
    outline-offset: 2px;
  }

  .page {
    width: 100%;
    max-width: calc(var(--page-width) + 2 * var(--page-gutter));
    margin: 0 auto;
    padding: var(--space-8) var(--page-gutter) 48px;
  }

  .page-narrow {
    --page-width: 1040px;
  }

  .page-head {
    margin-bottom: var(--space-6);
  }

  .page-title {
    margin: 0;
    font-size: var(--font-size-4xl);
  }

  .page-intro {
    margin: 6px 0 0;
    max-width: 65ch;
    font-size: var(--font-size-base);
    color: var(--ui-text-secondary);
  }

  .dialog {
    --dialog-width: 520px;
    --dialog-padding: 24px;
    width: min(var(--dialog-width), calc(100vw - 32px));
    max-width: none;
    max-height: calc(100dvh - 48px);
    padding: 0;
    border: none;
    border-radius: var(--radius-xl);
    background: var(--ui-panel);
    color: var(--ui-text);
    box-shadow: var(--shadow-dialog);
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .dialog:focus {
    outline: none;
  }

  .dialog::backdrop {
    background: rgba(18, 18, 23, 0.6);
  }

  .dialog[open] {
    animation: dialog-in 0.22s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .dialog-sm {
    --dialog-width: 440px;
  }

  .dialog-lg {
    --dialog-width: 720px;
  }

  .dialog-xl {
    --dialog-width: 1040px;
    --dialog-padding: 32px;
  }

  .dialog-body {
    padding: var(--dialog-padding);
  }

  .dialog-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-4);
    margin-bottom: var(--space-4);
  }

  .dialog-head .btn-icon {
    margin: -6px -8px 0 0;
  }

  .dialog-titles {
    min-width: 0;
  }

  .dialog-title {
    margin: 0;
    font-size: var(--font-size-2xl);
    line-height: 1.25;
    overflow-wrap: anywhere;
  }

  .dialog-sub {
    margin: 4px 0 0;
    font-size: var(--font-size-md);
    color: var(--ui-text-muted);
    overflow-wrap: anywhere;
  }

  .dialog-text {
    margin: 0 0 12px;
    color: var(--ui-text-secondary);
    font-size: var(--font-size-base);
    line-height: 1.5;
  }

  .dialog-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-2);
    margin-top: var(--space-5);
  }

  @keyframes dialog-in {
    from {
      opacity: 0;
      transform: translateY(12px) scale(0.98);
    }
  }

  @media (max-width: 520px) {
    .dialog-xl {
      --dialog-padding: 20px;
      width: 100vw;
      height: 100dvh;
      max-height: 100dvh;
      border-radius: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .dialog[open] {
      animation: none;
    }
  }

  .spinner {
    width: 14px;
    height: 14px;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .placeholder {
    border-radius: var(--radius-sm);
    background: var(--ui-surface-alt);
    color: transparent;
    user-select: none;
    animation: placeholder-pulse 1.6s ease-in-out infinite;
  }

  @keyframes placeholder-pulse {
    50% {
      opacity: 0.5;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .placeholder {
      animation: none;
    }
  }

  .icon-spinning {
    animation: spin 0.8s linear infinite;
    transform-origin: center;
  }

  @media (prefers-reduced-motion: reduce) {
    .icon-spinning {
      animation-duration: 2.4s;
    }
  }
}
`;
export const SPACES_LANDING_STYLES = `.landing {
  --code-surface: #17171d;
  --code-raised: #22222b;
  --code-border: #33333e;
  --code-text: #e6e8ee;
  --code-muted: #9aa2b0;
  min-height: 100vh;
  background: var(--snow);
  color: var(--black);

  .flag-banner {
    position: absolute;
    top: 0;
    left: 10px;
    width: 128px;
    height: auto;
    z-index: 999;
    border: 0;
  }

  /* Hero Section */
  .hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 64px;
    max-width: 1200px;
    margin: 0 auto;
    padding: 120px 32px 80px;
  }

  .hero-content {
    flex: 1;
    max-width: 560px;
  }

  .hero-logo {
    width: 64px;
    height: 64px;
    margin-bottom: 24px;
  }

  .hero-logo svg {
    width: 100%;
    height: 100%;
    fill: currentColor;
  }

  .hero-title {
    font-size: var(--font-size-7xl);
    font-weight: bold;
    color: var(--black);
    margin: 0 0 16px 0;
    line-height: 1.1;
  }

  .hero-subtitle {
    font-size: var(--font-size-3xl);
    color: var(--slate);
    margin: 0 0 16px 0;
    line-height: 1.4;
    font-weight: bold;
  }

  .hero-description {
    font-size: var(--font-size-xl);
    color: var(--ui-text-muted);
    margin: 0 0 32px 0;
    line-height: 1.6;
  }

  .hero-actions {
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
  }

  .btn-hero {
    gap: 10px;
    min-height: 52px;
    padding: 0 28px;
    border-radius: 12px;
    font-size: var(--font-size-xl);
  }

  .btn-hero.large {
    min-height: 60px;
    padding: 0 40px;
    font-size: var(--font-size-2xl);
  }

  /* Browser Mockup */
  .hero-visual {
    flex: 1;
    max-width: 520px;
  }

  .browser-mockup {
    background: var(--white);
    border-radius: 12px;
    border: 2px solid var(--smoke);
    overflow: hidden;
  }

  .browser-header {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 12px 16px;
    background: var(--snow);
    border-bottom: 1px solid var(--smoke);
  }

  .browser-dots {
    display: flex;
    gap: 8px;
  }

  .dot {
    width: 12px;
    height: 12px;
    border-radius: 50%;
  }

  .dot.red {
    background: var(--red);
  }
  .dot.yellow {
    background: var(--yellow);
  }
  .dot.green {
    background: var(--green);
  }

  .browser-url {
    flex: 1;
    padding: 6px 12px;
    background: var(--white);
    border-radius: 6px;
    font-size: var(--font-size-sm);
    color: var(--ui-text-muted);
    text-align: center;
  }

  .browser-content {
    padding: 24px;
    background: var(--code-surface);
    min-height: 200px;
  }

  .code-preview {
    font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Roboto Mono', monospace;
    font-size: var(--font-size-md);
    line-height: 1.6;
  }

  .code-line {
    color: var(--code-text);
    min-height: 22px;
  }

  .keyword {
    color: var(--purple);
  }
  .variable {
    color: var(--cyan);
  }
  .string {
    color: var(--green);
  }
  .function {
    color: var(--yellow);
  }

  /* Features Section */
  .features {
    background: var(--white);
    padding: 80px 32px;
  }

  .features-container {
    max-width: 1200px;
    margin: 0 auto;
    text-align: center;
  }

  .section-title {
    font-size: var(--font-size-6xl);
    font-weight: bold;
    color: var(--black);
    margin: 0 0 12px 0;
  }

  .section-subtitle {
    font-size: var(--font-size-2xl);
    color: var(--ui-text-muted);
    margin: 0 0 48px 0;
  }

  .kinds {
    margin: 0 0 24px;
    padding: 0;
    list-style: none;
    text-wrap: balance;
  }

  .kind {
    display: inline-block;
    width: 20%;
    box-sizing: border-box;
    padding: 0 12px;
    margin-bottom: 40px;
    vertical-align: top;
  }

  .kind-logo {
    display: block;
    width: 48px;
    height: 48px;
    margin: 0 auto 12px;
    object-fit: contain;
  }

  .kind-name {
    font-size: var(--font-size-xl);
    font-weight: bold;
    color: var(--black);
    margin: 0 0 4px 0;
  }

  .kind-summary {
    font-size: var(--font-size-base);
    color: var(--ui-text-muted);
    margin: 0;
    line-height: 1.4;
  }

  .features-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 32px;
  }

  .feature-card {
    padding: 32px;
    background: var(--snow);
    border-radius: 12px;
    text-align: left;
    transition: transform 0.125s ease-in-out;
  }

  .feature-card:hover {
    transform: translateY(-4px);
  }

  .feature-icon {
    display: block;
    width: 48px;
    height: 48px;
    margin-bottom: 16px;
    color: var(--red);
  }

  .feature-title {
    font-size: var(--font-size-2xl);
    font-weight: bold;
    color: var(--black);
    margin: 0 0 8px 0;
  }

  .feature-description {
    font-size: var(--font-size-lg);
    color: var(--ui-text-muted);
    margin: 0;
    line-height: 1.5;
  }

  /* Code Section */
  .code-section {
    background: var(--snow);
    padding: 80px 32px;
  }

  .code-section-container {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 64px;
    max-width: 1200px;
    margin: 0 auto;
  }

  .code-section-content {
    flex: 1;
    max-width: 480px;
  }

  .code-section-content .section-title {
    text-align: left;
  }

  .code-section-content .section-subtitle {
    text-align: left;
    margin-bottom: 32px;
  }

  .code-section-visual {
    flex: 1;
    max-width: 520px;
  }

  .code-block {
    background: var(--code-surface);
    border: 1px solid var(--code-border);
    border-radius: 12px;
    overflow: hidden;
  }

  .code-block-header {
    padding: 12px 16px;
    background: var(--code-raised);
    border-bottom: 1px solid var(--code-border);
  }

  .code-filename {
    font-size: var(--font-size-md);
    color: var(--code-muted);
    font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Roboto Mono', monospace;
  }

  .code-block-content {
    padding: 24px;
    font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Roboto Mono', monospace;
    font-size: var(--font-size-md);
    line-height: 1.6;
  }

  .code-block-content .code-line {
    color: var(--code-text);
    min-height: 22px;
  }

  .comment {
    color: var(--muted);
    font-style: italic;
  }

  /* CTA Section */
  .cta-section {
    background: var(--white);
    padding: 80px 32px;
    text-align: center;
  }

  .cta-container {
    max-width: 600px;
    margin: 0 auto;
  }

  .cta-title {
    font-size: var(--font-size-6xl);
    font-weight: bold;
    color: var(--black);
    margin: 0 0 12px 0;
  }

  .cta-subtitle {
    font-size: var(--font-size-2xl);
    color: var(--ui-text-muted);
    margin: 0 0 32px 0;
  }

  /* Footer */
  .landing-footer {
    background: var(--snow);
    border-top: 1px solid var(--smoke);
    padding: 56px 32px 32px;
  }

  .footer-content {
    max-width: 1200px;
    margin: 0 auto;
  }

  .footer-main {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 40px 64px;
  }

  .footer-brand {
    max-width: 320px;
  }

  .footer-brand .footer-brand-name {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 0 10px;
    color: var(--black);
    font-size: var(--font-size-xl);
    font-weight: bold;
  }

  .footer-brand-name svg {
    width: 24px;
    height: 24px;
    color: var(--red);
    fill: currentColor;
  }

  .footer-brand p,
  .footer-bottom {
    margin: 0;
    color: var(--ui-text-muted);
    font-size: var(--font-size-md);
    line-height: 1.6;
  }

  .footer-columns {
    display: flex;
    flex-wrap: wrap;
    gap: 32px 64px;
  }

  .footer-heading {
    margin: 0 0 14px;
    color: var(--black);
    font-size: var(--font-size-md);
    font-weight: bold;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }

  .footer-links {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .footer-content a {
    color: var(--black);
    font-size: var(--font-size-lg);
    text-decoration: underline;
    text-decoration-color: color-mix(in srgb, var(--black) 35%, transparent);
    text-decoration-thickness: 1px;
    text-underline-offset: 4px;
    transition:
      color 0.125s ease-in-out,
      text-decoration-color 0.125s ease-in-out;
  }

  .footer-content a:hover {
    color: var(--red);
    text-decoration-color: var(--red);
  }

  .footer-content a:focus-visible {
    outline: 2px solid var(--ui-focus);
    outline-offset: 3px;
    border-radius: 2px;
  }

  .footer-bottom {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 8px 24px;
    margin-top: 40px;
    padding-top: 20px;
    border-top: 1px solid var(--smoke);
  }

  .footer-bottom a {
    font-size: inherit;
  }

  .footer-heart {
    color: var(--red);
    vertical-align: -2px;
  }

  /* Responsive */
  @media (max-width: 900px) {
    .hero {
      flex-direction: column;
      padding-top: 100px;
      text-align: center;
    }

    .hero-content {
      max-width: 100%;
    }

    .hero-actions {
      justify-content: center;
    }

    .kind {
      width: 25%;
    }

    .hero-visual {
      max-width: 100%;
    }

    .features-grid {
      grid-template-columns: 1fr;
    }

    .code-section-container {
      flex-direction: column;
      text-align: center;
    }

    .code-section-content {
      max-width: 100%;
    }

    .code-section-content .section-title,
    .code-section-content .section-subtitle {
      text-align: center;
    }

    .code-section-visual {
      max-width: 100%;
      width: 100%;
    }

    .code-block {
      text-align: left;
    }
  }

  @media (max-width: 600px) {
    .flag-banner {
      width: 128px;
    }

    .hero-title {
      font-size: var(--font-size-5xl);
    }

    .hero-subtitle {
      font-size: var(--font-size-xl);
    }

    .features {
      padding: 64px 16px;
    }

    .kinds {
      text-wrap: wrap;
    }

    .kind {
      width: 50%;
      margin-bottom: 32px;
    }

    .features-grid {
      grid-template-columns: 1fr;
    }

    .section-title,
    .cta-title {
      font-size: var(--font-size-4xl);
    }

    .btn-hero.large {
      min-height: 52px;
      padding: 0 28px;
      font-size: var(--font-size-xl);
    }
  }
}

:is([data-theme='lgbtq'], [data-theme='sunset'], [data-theme='darkGradient']) .landing {
  background: transparent;

  .features,
  .code-section,
  .cta-section,
  .landing-footer {
    background: transparent;
  }

  .feature-card,
  .browser-mockup {
    background: color-mix(in srgb, var(--white) 70%, transparent);
    border: 1px solid color-mix(in srgb, var(--smoke) 80%, transparent);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
  }
}
`;
export const SPACES_HEADER_STYLES = `.app-header {
    padding: 16px 32px;
    border-bottom: 1px solid var(--ui-border-soft);
    background: var(--snow);
  }

  .app-header-inner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    max-width: 1200px;
    margin: 0 auto;
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    border-radius: 8px;
    color: var(--ui-text);
    text-decoration: none;
  }

  .brand:focus-visible {
    outline: 2px solid var(--ui-focus);
    outline-offset: 4px;
  }

  .brand-logo {
    display: inline-flex;
    color: var(--red);
    width: 32px;
    height: 32px;
  }

  .brand-logo img,
  .brand-logo svg {
    width: 100%;
    height: 100%;
    object-fit: contain;
    border-radius: 8px;
    fill: currentColor !important;
  }

  .brand-name {
    overflow: hidden;
    font-size: var(--font-size-2xl);
    font-weight: bold;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .header-end {
    display: flex;
    flex: none;
    align-items: center;
    gap: 4px;
  }

  .header-nav {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .nav-link {
    position: relative;
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    padding: 0 12px;
    border-radius: 999px;
    color: var(--ui-text-secondary);
    font-family:
      Phantom Sans,
      sans-serif;
    font-size: var(--font-size-base);
    font-weight: bold;
    white-space: nowrap;
    text-decoration: none;
    transition:
      background 0.15s ease-in-out,
      color 0.15s ease-in-out;
    -webkit-tap-highlight-color: transparent;
  }

  .nav-link::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: 2px;
    width: 16px;
    height: 3px;
    border-radius: 3px;
    background: var(--red);
    transform: translateX(-50%) scaleX(0);
    transition: transform 0.2s ease-out;
  }

  .nav-link:hover {
    background: var(--ui-hover);
    color: var(--ui-text);
  }

  .nav-link[aria-current='page'] {
    color: var(--ui-text);
  }

  .nav-link[aria-current='page']::after {
    transform: translateX(-50%) scaleX(1);
  }

  .nav-menu {
    position: relative;
    display: none;
  }

  .nav-toggle {
    display: inline-grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--ui-text);
    cursor: pointer;
    transition: background 0.15s ease-in-out;
    -webkit-tap-highlight-color: transparent;
  }

  .nav-toggle:hover,
  .nav-toggle[aria-expanded='true'] {
    background: var(--ui-hover);
  }

  .nav-toggle .menu-icon {
    width: 22px;
    height: 22px;
    pointer-events: none;
  }

  .nav-panel .account-menu-item {
    position: relative;
    padding-left: 18px;
  }

  .nav-panel .account-menu-item[aria-current='page']::before {
    content: '';
    position: absolute;
    top: 50%;
    left: 6px;
    width: 4px;
    height: 16px;
    border-radius: 4px;
    background: var(--red);
    transform: translateY(-50%);
  }

  .nav-link:focus-visible,
  .nav-toggle:focus-visible,
  .account-button:focus-visible,
  .account-menu-item:focus-visible {
    outline: 2px solid var(--ui-focus);
    outline-offset: 2px;
  }

  .account {
    position: relative;
    margin-left: 8px;
  }

  .account-button {
    display: inline-flex;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    cursor: pointer;
    transition:
      transform 0.15s ease-out,
      box-shadow 0.15s ease-out;
    -webkit-tap-highlight-color: transparent;
  }

  .account-button:hover {
    transform: scale(1.06);
  }

  .account-button[aria-expanded='true'] {
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-text) 22%, transparent);
  }

  .account-avatar {
    display: inline-grid;
    place-items: center;
    flex: none;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: var(--ui-surface-alt);
    color: var(--ui-text);
    font-family:
      Phantom Sans,
      sans-serif;
    font-size: var(--font-size-lg);
    font-weight: bold;
    text-transform: uppercase;
  }

  .account-photo {
    display: block;
    object-fit: cover;
  }

  .account-menu {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    z-index: 20;
    min-width: 190px;
    padding: 6px;
    border: 1px solid var(--ui-border-soft);
    border-radius: 12px;
    background: var(--ui-panel);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.16);
  }

  .account-menu-name {
    margin: 0;
    padding: 8px 10px 4px;
    overflow: hidden;
    color: var(--ui-text);
    font-size: var(--font-size-base);
    font-weight: bold;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .account-menu-item {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 8px 10px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--ui-text);
    font-family:
      Phantom Sans,
      sans-serif;
    font-size: var(--font-size-base);
    font-weight: bold;
    text-align: left;
    text-decoration: none;
    cursor: pointer;
  }

  .account-menu-item:hover,
  .account-menu-item[aria-current='page'] {
    background: var(--ui-hover);
  }

  .account-menu-danger {
    color: var(--ui-danger);
  }

  .menu-icon {
    flex: none;
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .account-menu-divider {
    height: 1px;
    margin: 6px 4px;
    background: var(--ui-border-soft);
  }

  @media (max-width: 768px) {
    .app-header {
      padding: 12px 16px;
    }
  }

  @media (max-width: 640px) {
    .header-nav {
      display: none;
    }

    .nav-menu {
      display: block;
    }

    .brand-name {
      font-size: var(--font-size-xl);
    }
  }`;
export const SPACES_DASHBOARD_STYLES = `.view-switcher {
  display: flex;
  gap: 4px;
  padding: 4px;
  background: var(--ui-surface-alt);
  border: 1px solid var(--ui-border-soft);
  border-radius: 12px;
}

.view-tab {
  display: inline-grid;
  place-items: center;
  width: 36px;
  min-height: 32px;
  padding: 0;
  background: transparent;
  border: none;
  border-radius: 8px;
  color: var(--ui-text-muted);
  font-size: var(--font-size-md);
  font-weight: bold;
  font-family:
    Phantom Sans,
    sans-serif;
  cursor: pointer;
  transition:
    background 0.15s ease-in-out,
    color 0.15s ease-in-out;
  -webkit-tap-highlight-color: transparent;
}

.view-tab:hover:not(.active) {
  color: var(--ui-text);
}

.view-tab:focus-visible {
  outline: 2px solid var(--ui-focus);
  outline-offset: 2px;
}

.view-tab.active {
  background: var(--white);
  color: var(--ui-text);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
  cursor: default;
}

.form-group {
  margin-bottom: 24px;
}

.form-label {
  display: block;
  margin-bottom: 8px;
  font-size: var(--font-size-lg);
  font-weight: bold;
  color: var(--black);
}

.form-input {
  width: 100%;
}

.spaces-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
  gap: 16px;
  align-items: start;
}

.space-card {
  min-width: 0;
  background: var(--white);
  padding: 16px;
  border-radius: 12px;
  border: 2px solid var(--smoke);
}

.space-card:has(.space-menu-list) {
  position: relative;
  z-index: 30;
}

.space-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 6px;
}

.space-identity {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 0;
}

.space-logo {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  object-fit: contain;
}

.space-logo-fallback {
  display: grid;
  place-items: center;
  border-radius: 8px;
  background: var(--ui-surface-alt);
  color: var(--ui-text-muted);
  font-size: var(--font-size-xl);
  font-weight: bold;
  text-transform: uppercase;
}

.space-name {
  margin: 0;
  min-width: 0;
  font-size: var(--font-size-xl);
  font-weight: bold;
  line-height: 1.25;
  color: var(--black);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.space-name-button {
  max-width: 100%;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}

.space-name-button:hover {
  color: var(--ui-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.space-name-button:focus-visible {
  outline: 2px solid var(--ui-focus);
  outline-offset: -2px;
}

.btn-icon.save {
  color: var(--ui-success);
}

.space-rename {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.space-rename-input {
  flex: 1;
  min-width: 0;
  padding: 4px 10px;
  border: 2px solid var(--ui-accent);
  border-radius: 8px;
  background: var(--white);
  color: var(--black);
  font-family:
    Phantom Sans,
    sans-serif;
  font-size: var(--font-size-lg);
  font-weight: bold;
}

.space-rename-input:focus {
  outline: 3px solid color-mix(in srgb, var(--ui-focus) 25%, transparent);
  outline-offset: 0;
}

.rename-notes {
  display: grid;
  gap: 4px;
  margin: 0 0 10px;
}

.rename-error {
  margin: 0;
  font-size: var(--font-size-sm);
  color: var(--ui-danger);
}

.rename-note {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--ui-text-muted);
}

.space-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 8px;
  margin: 0 0 16px;
  font-size: var(--font-size-md);
  color: var(--ui-text-muted);
}

.space-card .space-meta {
  margin-bottom: 12px;
}

.space-meta .space-created {
  flex-basis: 100%;
}

.space-meta time {
  color: var(--ui-text-secondary);
  text-decoration: underline dotted color-mix(in srgb, currentColor 45%, transparent);
  text-underline-offset: 3px;
  cursor: help;
}

.status-dot {
  --status: var(--muted);
  position: relative;
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--status) 15%, transparent);
  color: var(--status);
}

.status-dot::before {
  content: '';
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--status);
}

.status-running {
  --status: var(--green);
}

.status-starting {
  --status: var(--green);
}

.status-stopping,
.status-stopped {
  --status: var(--muted);
}

.status-deleting {
  --status: var(--red);
}

.status-locked {
  --status: var(--orange);
}

.status-running::before {
  animation: status-pulse 2.4s ease-out infinite;
}

.status-starting::before,
.status-stopping::before,
.status-deleting::before {
  width: 12px;
  height: 12px;
  border: 2px solid var(--status);
  border-right-color: transparent;
  background: transparent;
  animation: spin 0.8s linear infinite;
}

.status-locked::before {
  content: none;
}

.status-unknown::before {
  width: 8px;
  height: 8px;
  border: 2px solid var(--status);
  background: transparent;
}

@keyframes status-pulse {
  0% {
    box-shadow: 0 0 0 0 color-mix(in srgb, var(--green) 60%, transparent);
  }
  70%,
  100% {
    box-shadow: 0 0 0 7px color-mix(in srgb, var(--green) 0%, transparent);
  }
}

@media (prefers-reduced-motion: reduce) {
  .status-running::before {
    animation: none;
  }
}

.locked-note {
  margin: 0;
  font-size: var(--font-size-md);
  color: var(--ui-warning);
}

.restart-note {
  margin: 0 0 12px;
  padding: 10px 12px;
  border-left: 3px solid var(--orange);
  border-radius: 6px;
  background: color-mix(in srgb, var(--orange) 12%, transparent);
  font-size: var(--font-size-md);
  color: var(--black);
}

.update-note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  margin: 0 0 12px;
  padding: 8px 8px 8px 12px;
  border-left: 3px solid var(--green);
  border-radius: 6px;
  background: color-mix(in srgb, var(--green) 10%, transparent);
  font-size: var(--font-size-md);
  color: var(--black);
}

.space-card > *,
.space-card .primary-actions {
  transition: opacity 0.2s ease-out;
}

.space-card.refreshing > :not(.space-actions),
.space-card.refreshing .primary-actions,
.space-card.refreshing .tool-actions > :not(:first-child) {
  opacity: 0.45;
}

.space-card.refreshing .btn-icon:disabled {
  opacity: 1;
  cursor: progress;
}

.space-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.primary-actions {
  display: flex;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.tool-actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}

.space-menu {
  position: relative;
}

.space-menu-list {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 20;
  min-width: 190px;
  padding: 6px;
  border: 1px solid var(--ui-border-soft);
  border-radius: 10px;
  background: var(--ui-panel);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.16);
}

.space-menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--ui-text);
  font-family:
    Phantom Sans,
    sans-serif;
  font-size: var(--font-size-base);
  font-weight: bold;
  text-align: left;
  cursor: pointer;
}

.space-menu-item:hover {
  background: var(--ui-hover);
}

.space-menu-item:focus-visible {
  outline: 2px solid var(--ui-focus);
  outline-offset: -2px;
}

.space-menu-item.danger {
  color: var(--ui-danger);
}

.space-menu-item.danger:hover {
  background: color-mix(in srgb, var(--red) 10%, transparent);
}

.space-menu-label {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}

.space-menu-icon {
  flex: none;
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.space-menu-hint {
  font-weight: normal;
  font-size: var(--font-size-sm);
  color: var(--ui-text-muted);
  font-variant-numeric: tabular-nums;
}

kbd.space-menu-hint {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 20px;
  padding: 2px 6px 0;
  line-height: 1;
  border: 1px solid var(--ui-border-soft);
  border-radius: 4px;
  font-family: inherit;
  font-size: var(--font-size-xs);
}

.action-btn {
  flex: 0 0 auto;
  min-width: 96px;
}

.stop-confirm {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  flex: 1;
  min-width: 0;
}

.stop-confirm-text {
  flex: 1 1 200px;
  margin: 0;
  font-size: var(--font-size-md);
  color: var(--ui-text);
}

.stop-confirm-actions {
  display: flex;
  gap: 8px;
}

.action-btn.busy {
  background: var(--ui-surface-alt);
  color: var(--ui-text-muted);
  text-transform: capitalize;
}

.action-btn.busy:disabled {
  opacity: 1;
  cursor: progress;
}

@media (max-width: 768px) {
  .spaces-grid {
    grid-template-columns: 1fr;
  }
}

.search-input {
  flex: 1 1 240px;
  min-width: 200px;
}

.space-header-right {
  display: flex;
  align-items: center;
  gap: 4px;
}
.fav-btn:hover:not(:disabled) {
  background: var(--ui-hover);
  color: var(--yellow);
}

.fav-btn.active {
  color: var(--yellow);
}

.space-card.list-mode {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 6px 12px 6px 16px;
  border: none;
  border-radius: 0;
  background: transparent;
}

.space-card.list-mode + .space-card.list-mode {
  border-top: 1px solid var(--ui-border-soft);
}

.space-card.list-mode .space-header {
  flex: 1 1 240px;
  min-width: 0;
  margin-bottom: 0;
}

.space-card.list-mode .space-meta {
  flex: 0 0 210px;
  min-width: 0;
  margin: 0;
}

.space-card.list-mode .space-actions {
  flex: 0 0 auto;
  justify-content: flex-end;
}

.space-card.list-mode > :not(.space-header):not(.space-meta):not(.space-actions) {
  flex-basis: 100%;
  order: 5;
  margin: 0 0 6px;
}

.space-card.list-mode .primary-actions {
  flex: 0 0 auto;
  justify-content: flex-end;
  min-width: 212px;
}

@media (max-width: 640px) {
  .space-card.list-mode .space-meta {
    flex: 1 1 auto;
  }

  .space-card.list-mode .primary-actions {
    min-width: 0;
  }
}

.actions-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 24px;
  align-items: center;
}

.toolbar-end {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.space-limit {
  margin: 0 4px;
  font-size: var(--font-size-sm);
  color: var(--ui-text-secondary);
  font-variant-numeric: tabular-nums;
}

.space-limit.full {
  color: var(--ui-text);
}

@media (max-width: 640px) {
  .actions-bar .search-input {
    flex-basis: 100%;
    min-width: 0;
  }

  .actions-bar .filter-select {
    flex: 1 1 0;
    min-width: 0;
  }

  .toolbar-end {
    flex-basis: 100%;
    flex-wrap: wrap;
  }

  .space-limit {
    order: 1;
    flex-basis: 100%;
    margin: 0;
    text-align: right;
  }

  .toolbar-end .btn-primary {
    margin-left: auto;
    flex-shrink: 0;
  }
}
.spaces-grid.list-view {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0;
  border: 2px solid var(--smoke);
  border-radius: 12px;
  background: var(--white);
}

.space-header.renaming .space-header-right {
  display: none;
}`;
export const SPACES_CREDIT_LINE = `<span class="credit">UI adapted from <a href="https://github.com/hackclub/spaces" target="_blank" rel="noopener">Hack Club Spaces</a> by Hack Club, used under the <a href="https://github.com/hackclub/spaces/blob/main/LICENSE" target="_blank" rel="noopener">MIT License</a></span>`;
