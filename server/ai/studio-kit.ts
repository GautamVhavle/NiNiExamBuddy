// server/ai/studio-kit.ts, the NiNi Studio Kit: a compact, self-contained
// design system injected into every generated cheat sheet and one-page visual.
// The model uses the documented `nini-*` classes; the kit stylesheet is added
// server-side on finalization (and stripped before any HTML goes back to a
// model) so saved and exported artifacts are self-contained and render the same
// inside the sandboxed frame, in a new tab and in print.
import type { StudioArtifactKind } from '../../shared/types.ts'

export const STUDIO_KIT_VERSION = '1'
export const STUDIO_KIT_STYLE_ID = 'nini-studio-kit'

/** Rough Copy palette + components shared by cheat sheets and one-page visuals. */
export const STUDIO_KIT_CSS = `
/* NiNi Studio Kit v1: injected by the server. Use the classes, override tokens in :root. */
*,*::before,*::after{box-sizing:border-box}
:root{
  --nini-ink:#17161c;
  --nini-paper:#fbfaf6;
  --nini-card:#fffdf8;
  --nini-muted:#5a5865;
  --nini-line:rgba(23,22,28,.14);
  --nini-blue:#3d5bf5;
  --nini-lemon:#ffe27a;
  --nini-pink:#ffb3ca;
  --nini-mint:#a9e6c4;
  --nini-sky:#8ed8ff;
  --nini-lilac:#d9ccff;
  --nini-peach:#ffd2ae;
  --nini-coral:#ff6b6b;
  --nini-hl:#ffe37a;
  --nini-shadow:4px 4px 0 var(--nini-ink);
  --nini-shadow-sm:2px 2px 0 var(--nini-ink);
  --nini-font-display:ui-rounded,"SF Pro Rounded","Avenir Next","Segoe UI",system-ui,-apple-system,sans-serif;
  --nini-font-body:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
  --nini-font-hand:"Bradley Hand","Segoe Print","Chalkboard SE","Comic Sans MS",cursive;
  --nini-font-mono:ui-monospace,"SF Mono",Menlo,Consolas,"Liberation Mono",monospace;
  color-scheme:light;
}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;background:var(--nini-paper);color:var(--nini-ink);font-family:var(--nini-font-body);line-height:1.5;-webkit-font-smoothing:antialiased}
img,svg,canvas,video{max-width:100%}
svg{display:block}
h1,h2,h3,h4{margin:0;line-height:1.08;letter-spacing:-.03em}
p{margin:0}
button{font:inherit}

.nini-sheet,.nini-poster{
  position:relative;width:100%;margin:0 auto;min-height:100dvh;
  padding:clamp(14px,2.6vw,32px);
  background-color:var(--nini-paper);color:var(--nini-ink);
  font-family:var(--nini-font-body);overflow-wrap:anywhere;
}
.nini-sheet{
  max-width:1380px;display:flex;flex-direction:column;gap:clamp(12px,1.8vw,20px);
  background-image:
    radial-gradient(circle at 10% 4%,rgba(255,226,122,.38),transparent 30%),
    radial-gradient(circle at 92% 8%,rgba(142,216,255,.32),transparent 32%),
    radial-gradient(rgba(23,22,28,.085) 1px,transparent 1.2px);
  background-size:auto,auto,18px 18px;
}
.nini-poster{
  max-width:1460px;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));
  gap:clamp(10px,1.5vw,18px);align-items:start;
  background-image:
    radial-gradient(circle at 8% 4%,rgba(255,179,202,.34),transparent 34%),
    radial-gradient(circle at 94% 8%,rgba(169,230,196,.36),transparent 36%),
    radial-gradient(circle at 50% 104%,rgba(217,204,255,.36),transparent 42%),
    radial-gradient(rgba(23,22,28,.07) 1px,transparent 1.2px);
  background-size:auto,auto,auto,22px 22px;
}
.nini-poster>*{min-width:0;grid-column:span 12}
.nini-zone{min-width:0}
.nini-z3{grid-column:span 3}
.nini-z4{grid-column:span 4}
.nini-z5{grid-column:span 5}
.nini-z6{grid-column:span 6}
.nini-z7{grid-column:span 7}
.nini-z8{grid-column:span 8}
.nini-z12{grid-column:span 12}
.nini-row{grid-column:span 12;display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:clamp(10px,1.5vw,18px);align-items:start;min-width:0}
.nini-row>*{min-width:0}
@media (max-width:980px){
  .nini-poster{display:flex;flex-direction:column}
  .nini-poster>*{width:100%}
  .nini-row{display:flex;flex-direction:column}
  .nini-row>*{width:100%}
}

.nini-head{display:flex;flex-direction:column;gap:.5rem;min-width:0}
.nini-head-row{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .75rem}
.nini-kicker{display:inline-flex;align-items:center;gap:.35rem;font-family:var(--nini-font-hand);font-weight:700;font-size:clamp(.72rem,1.4vw,.86rem);letter-spacing:.08em;text-transform:uppercase;color:#c9435a}
.nini-title{font-family:var(--nini-font-display);font-weight:800;font-size:clamp(1.7rem,4.2vw,3.1rem);line-height:1.02;letter-spacing:-.045em;color:var(--nini-ink);text-wrap:balance}
.nini-subtitle{max-width:72ch;font-size:clamp(.86rem,1.5vw,1.02rem);line-height:1.45;color:var(--nini-muted)}
.nini-h2{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .55rem;font-family:var(--nini-font-display);font-weight:800;font-size:clamp(1.02rem,1.9vw,1.32rem);letter-spacing:-.025em;line-height:1.15}
.nini-h3{font-family:var(--nini-font-display);font-weight:700;font-size:1rem;letter-spacing:-.02em}

.nini-badge,.nini-chip,.nini-sticker{display:inline-flex;align-items:center;gap:.3rem;white-space:nowrap}
.nini-badge{font-family:var(--nini-font-hand);font-weight:700;font-size:.76rem;line-height:1;padding:.34rem .62rem;border:2px solid var(--nini-ink);border-radius:999px;background:var(--nini-lemon);color:var(--nini-ink);box-shadow:var(--nini-shadow-sm)}
.nini-badge.is-lemon{background:var(--nini-lemon)}
.nini-badge.is-pink{background:var(--nini-pink)}
.nini-badge.is-mint{background:var(--nini-mint)}
.nini-badge.is-sky{background:var(--nini-sky)}
.nini-badge.is-lilac{background:var(--nini-lilac)}
.nini-badge.is-peach{background:var(--nini-peach)}
.nini-badge.is-ink{background:var(--nini-ink);color:#fff}
.nini-chip{font-family:var(--nini-font-mono);font-weight:600;font-size:.68rem;letter-spacing:.02em;padding:.32rem .58rem;border:1.5px solid var(--nini-ink);border-radius:8px;background:var(--nini-card);color:var(--nini-ink)}
.nini-pillrow{display:flex;flex-wrap:wrap;gap:.4rem .45rem}
.nini-sticker{font-family:var(--nini-font-hand);font-weight:700;font-size:.8rem;padding:.4rem .7rem;border:2px solid var(--nini-ink);border-radius:12px;background:var(--nini-pink);color:var(--nini-ink);box-shadow:var(--nini-shadow-sm);transform:rotate(-2deg)}
.nini-sticker.is-lemon{background:var(--nini-lemon)}
.nini-sticker.is-mint{background:var(--nini-mint)}
.nini-sticker.is-sky{background:var(--nini-sky)}
.nini-sticker.is-lilac{background:var(--nini-lilac)}

.nini-hl{background:linear-gradient(180deg,transparent 10%,var(--nini-hl) 10% 90%,transparent 90%);box-decoration-break:clone;-webkit-box-decoration-break:clone;padding:0 .08em;color:var(--nini-ink)}
.nini-hl.is-pink{--nini-hl:var(--nini-pink)}
.nini-hl.is-mint{--nini-hl:var(--nini-mint)}
.nini-hl.is-sky{--nini-hl:var(--nini-sky)}
.nini-hl.is-lilac{--nini-hl:var(--nini-lilac)}
.nini-hl.is-lemon{--nini-hl:var(--nini-lemon)}

.nini-chit{
  --nini-accent:var(--nini-lemon);
  position:relative;min-width:0;display:flex;flex-direction:column;gap:.55rem;
  padding:clamp(.8rem,1.4vw,1.05rem);
  background:var(--nini-card);color:var(--nini-ink);
  border:2px solid var(--nini-ink);border-top:9px solid var(--nini-accent);
  border-radius:16px;box-shadow:var(--nini-shadow);
}
.nini-chit.is-lemon{--nini-accent:var(--nini-lemon)}
.nini-chit.is-pink{--nini-accent:var(--nini-pink)}
.nini-chit.is-mint{--nini-accent:var(--nini-mint)}
.nini-chit.is-sky{--nini-accent:var(--nini-sky)}
.nini-chit.is-lilac{--nini-accent:var(--nini-lilac)}
.nini-chit.is-peach{--nini-accent:var(--nini-peach)}
.nini-chit.is-coral{--nini-accent:var(--nini-coral)}
.nini-chit-head{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .55rem}
.nini-chit-head h2,.nini-chit-head h3{font-family:var(--nini-font-display);font-weight:800;font-size:clamp(.98rem,1.7vw,1.18rem);letter-spacing:-.025em;line-height:1.15}
.nini-chit-body{font-size:clamp(.8rem,1.25vw,.94rem);line-height:1.5}

.nini-sheet-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:clamp(12px,1.6vw,18px);align-items:stretch}
.nini-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:clamp(10px,1.4vw,16px)}
.nini-split{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(10px,1.5vw,18px)}
.nini-stack{display:flex;flex-direction:column;gap:.6rem;min-width:0}

.nini-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:.36rem;font-size:clamp(.8rem,1.25vw,.93rem);line-height:1.45}
.nini-list>li{position:relative;padding-left:1.05em;min-width:0;overflow-wrap:anywhere}
.nini-list>li::before{content:"";position:absolute;left:0;top:.52em;width:.42em;height:.42em;border-radius:999px;background:var(--nini-accent,var(--nini-blue));box-shadow:0 0 0 2px rgba(23,22,28,.12)}
.nini-steps{list-style:none;margin:0;padding:0;counter-reset:nini-step;display:flex;flex-direction:column;gap:.5rem;font-size:clamp(.8rem,1.25vw,.93rem);line-height:1.45}
.nini-steps>li{counter-increment:nini-step;position:relative;padding-left:1.9em;min-width:0;overflow-wrap:anywhere}
.nini-steps>li::before{content:counter(nini-step);position:absolute;left:0;top:-.05em;width:1.4em;height:1.4em;display:flex;align-items:center;justify-content:center;border:2px solid var(--nini-ink);border-radius:999px;background:var(--nini-lemon);font-family:var(--nini-font-mono);font-weight:800;font-size:.72em;line-height:1;box-shadow:1px 1px 0 var(--nini-ink)}

.nini-formula{display:block;max-width:100%;overflow-x:auto;padding:.55rem .75rem;border:2px solid var(--nini-ink);border-radius:12px;background:#fff7d6;color:var(--nini-ink);font-family:var(--nini-font-mono);font-weight:700;font-size:clamp(.82rem,1.3vw,.96rem);line-height:1.55;box-shadow:var(--nini-shadow-sm)}
.nini-formula-label{display:inline-block;margin-right:.45rem;font-family:var(--nini-font-mono);font-size:.64rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--nini-muted);vertical-align:middle}
.nini-formula.is-card>.nini-formula-label{display:block;margin:0 0 .32rem}
.nini-formula .nini-frac{vertical-align:-.45em}
.nini-frac{display:inline-flex;flex-direction:column;align-items:center;vertical-align:-.45em;margin:0 .12em;line-height:1.02;font-weight:700}
.nini-frac>span{padding:0 .18em}
.nini-frac>span:first-child{border-bottom:2px solid currentColor}

.nini-trap{display:flex;flex-direction:column;gap:.28rem;min-width:0;padding:.62rem .78rem;border:2px solid var(--nini-ink);border-left:8px solid var(--nini-coral);border-radius:12px;background:#ffe9ec;color:var(--nini-ink);font-size:clamp(.78rem,1.2vw,.9rem);line-height:1.45}
.nini-trap-label{display:inline-flex;align-self:flex-start;align-items:center;gap:.3rem;padding:.16rem .45rem;border-radius:6px;background:var(--nini-coral);color:#fff;font-family:var(--nini-font-mono);font-size:.64rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.nini-sticky{position:relative;min-width:0;padding:1.05rem .95rem .85rem;border:2px solid var(--nini-ink);border-radius:12px;background:#fff3a8;color:var(--nini-ink);box-shadow:var(--nini-shadow);font-family:var(--nini-font-hand);font-weight:700;font-size:clamp(.86rem,1.45vw,1.02rem);line-height:1.4;transform:rotate(-1.2deg)}
.nini-sticky>.nini-sticky-label{display:block;margin-bottom:.3rem;font-family:var(--nini-font-mono);font-size:.62rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#7a6a14}
.nini-tape::before{content:"";position:absolute;top:-11px;left:50%;width:74px;height:20px;transform:translateX(-50%) rotate(-3deg);background:rgba(217,204,255,.92);border:1.5px solid rgba(23,22,28,.35);border-radius:2px;box-shadow:0 1px 0 rgba(23,22,28,.15);pointer-events:none}

.nini-idea{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem .8rem;min-width:0;padding:clamp(.75rem,1.4vw,1rem) clamp(.85rem,1.8vw,1.2rem);border:2px solid var(--nini-ink);border-radius:16px;background:var(--nini-ink);color:#fff;font-size:clamp(.86rem,1.5vw,1.04rem);font-weight:600;line-height:1.45;box-shadow:var(--nini-shadow)}
.nini-idea .nini-badge{box-shadow:none}
.nini-idea .nini-hl{color:var(--nini-ink)}
.nini-takeaway{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem .75rem;min-width:0;padding:clamp(.7rem,1.4vw,.95rem) clamp(.85rem,1.6vw,1.1rem);border:2px solid var(--nini-ink);border-radius:14px;background:var(--nini-mint);color:var(--nini-ink);font-size:clamp(.82rem,1.35vw,.96rem);font-weight:600;line-height:1.45;box-shadow:var(--nini-shadow-sm)}
.nini-takeaway.is-lemon{background:var(--nini-lemon)}
.nini-takeaway.is-pink{background:var(--nini-pink)}
.nini-takeaway.is-sky{background:var(--nini-sky)}
.nini-takeaway.is-lilac{background:var(--nini-lilac)}
.nini-rule{margin:.25rem 0;border:0;border-top:2px dashed rgba(23,22,28,.25)}

.nini-diagram{position:relative;margin:0;min-width:0;display:flex;flex-direction:column;gap:.5rem;padding:clamp(.7rem,1.4vw,1rem);border:2px solid var(--nini-ink);border-radius:16px;background:var(--nini-card);box-shadow:var(--nini-shadow)}
.nini-diagram>svg{width:100%;height:auto;display:block}
.nini-diagram-cap{font-family:var(--nini-font-hand);font-weight:700;font-size:clamp(.72rem,1.1vw,.84rem);line-height:1.35;color:var(--nini-muted)}

.nini-table-wrap{width:100%;max-width:100%;overflow-x:auto;border:2px solid var(--nini-ink);border-radius:12px;background:var(--nini-card);box-shadow:var(--nini-shadow-sm)}
.nini-table{width:100%;border-collapse:collapse;font-size:clamp(.68rem,1.05vw,.82rem)}
.nini-table th,.nini-table td{padding:.34rem .45rem;border-bottom:1px solid rgba(23,22,28,.14);text-align:left;vertical-align:middle;overflow-wrap:normal;word-break:normal}
.nini-table th{background:var(--nini-lemon);font-weight:800;white-space:nowrap}
.nini-table td:first-child{white-space:nowrap;font-weight:700}
.nini-table tr:last-child td{border-bottom:0}

.nini-float{animation:nini-float 6s ease-in-out infinite alternate}
@keyframes nini-float{to{transform:translateY(-5px)}}
.nini-center{text-align:center}
.nini-muted{color:var(--nini-muted)}
.nini-hand{font-family:var(--nini-font-hand);font-weight:700}
.nini-mono{font-family:var(--nini-font-mono)}

@media (max-width:720px){
  .nini-split{grid-template-columns:1fr}
}
@media (prefers-reduced-motion:reduce){
  .nini-float{animation:none!important}
}
@media print{
  @page{size:A4;margin:10mm}
  html,body{background:#fff!important}
  .nini-sheet,.nini-poster{max-width:none;min-height:0;padding:0;background-image:none!important}
  .nini-poster{display:flex;flex-direction:column;gap:8px}
  .nini-poster>*{grid-column:auto!important}
  .nini-sheet{gap:8px}
  .nini-chit,.nini-sticky,.nini-idea,.nini-trap,.nini-diagram,.nini-takeaway,.nini-formula,.nini-table-wrap{box-shadow:none;break-inside:avoid;page-break-inside:avoid}
  .nini-float{animation:none!important}
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
`.trim()

/**
 * Compact class reference for prompts (the model never sees the CSS itself,
 * only the class names and what they render as).
 */
export const STUDIO_KIT_DOCS = `<studio_kit>
The server injects the NiNi Studio Kit CSS (v${STUDIO_KIT_VERSION}) into your document automatically before your own <style>. Do NOT copy, redefine or include the kit CSS; do NOT add a <style id="nini-studio-kit">. Use the kit classes below and add a compact <style> only for art direction (colours via :root token overrides, one background texture, SVG styling, accent tweaks).

Tokens you can override in :root: --nini-ink, --nini-paper, --nini-card, --nini-muted, --nini-blue, --nini-lemon, --nini-pink, --nini-mint, --nini-sky, --nini-lilac, --nini-peach, --nini-coral, --nini-hl, --nini-font-display, --nini-font-hand, --nini-font-mono.

Page shells:
- <main class="nini-sheet"> for cheat sheets: paper + dot-grid background, max-width 1380px, vertical flex column, vertical scroll.
- <main class="nini-poster"> for visuals: 12-column poster grid with soft colour blobs, max-width 1460px, collapses to one column under 980px. Keep zones as DIRECT children of .nini-poster, or group zones in one row with <div class="nini-row"> (itself a direct child). Zones use <section class="nini-zone nini-z3">; span helpers: nini-z3, nini-z4, nini-z5, nini-z6, nini-z7, nini-z8, nini-z12 (unknown direct children default to full width).

Components (all responsive, print-aware):
- Header: .nini-head > .nini-kicker (small red hand label), .nini-title (huge display title), .nini-subtitle, .nini-head-row (flex row for badges).
- .nini-h2 (zone/chit heading), .nini-h3 (small heading).
- .nini-badge + colour class is-lemon|is-pink|is-mint|is-sky|is-lilac|is-peach|is-ink; .nini-chip (mono chip); .nini-pillrow (wrapping chip row); .nini-sticker (rotated sticker tag, optional is-lemon/is-mint/is-sky/is-lilac).
- .nini-hl (yellow highlighter mark; variants is-pink, is-mint, is-sky, is-lilac, is-lemon) around key words.
- .nini-chit (thick ink card with offset shadow and coloured top bar; colour class is-lemon|is-pink|is-mint|is-sky|is-lilac|is-peach|is-coral) > optional .nini-chit-head (heading + .nini-badge) + body content. Add .nini-tape to a chit or sticky for washi tape.
- .nini-list (clean bullets), .nini-steps (numbered circles), .nini-formula (boxed formula, add .is-card for stacked label+formula; label with .nini-formula-label), .nini-frac (<span class="nini-frac"><span>1</span><span>2</span></span>), .nini-rule (dashed divider), .nini-stack (vertical stack gap).
- .nini-trap (> .nini-trap-label + text), .nini-sticky (> .nini-sticky-label + text; use for memory hooks/mnemonics), .nini-idea (dark big-idea band with white text), .nini-takeaway (closing takeaway strip, optional is-lemon/is-pink/is-sky/is-lilac).
- .nini-diagram (framed diagram panel; put one inline <svg viewBox="..."> inside, plus optional <figcaption class="nini-diagram-cap">), .nini-grid (auto-fit responsive grid), .nini-sheet-grid (auto-fit card grid for cheat sheets, min 290px), .nini-split (2 columns collapsing to 1 on phones), .nini-table-wrap > table.nini-table (responsive table), .nini-float (gentle float animation; reduced-motion safe), .nini-center, .nini-muted, .nini-hand, .nini-mono.
</studio_kit>`

/** Removes any previously injected kit stylesheet (idempotent, safe on arbitrary model HTML). */
export function stripStudioKit(html: string): string {
  return html.replace(
    /<style\b[^>]*\bid\s*=\s*(?:"nini-studio-kit"|'nini-studio-kit'|nini-studio-kit)[^>]*>[\s\S]*?<\/style>\s*/gi,
    '',
  )
}

/** Injects the kit stylesheet right after <head> for cheat sheets and visuals. Games are unchanged. */
export function injectStudioKit(html: string, kind: StudioArtifactKind): string {
  if (kind === 'game') return html
  const clean = stripStudioKit(html)
  const tag = `<style id="${STUDIO_KIT_STYLE_ID}" data-kit="v${STUDIO_KIT_VERSION}">\n${STUDIO_KIT_CSS}\n</style>\n`
  const head = /<head\b[^>]*>/i.exec(clean)
  if (head) {
    const at = head.index + head[0].length
    return `${clean.slice(0, at)}\n${tag}${clean.slice(at)}`
  }
  const root = /<html\b[^>]*>/i.exec(clean)
  if (root) {
    const at = root.index + root[0].length
    return `${clean.slice(0, at)}\n<head>${tag}</head>${clean.slice(at)}`
  }
  return `${tag}${clean}`
}
