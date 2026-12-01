/**
 * Intro sequence for the home page.
 *
 * 1. The face draws itself, stroke by stroke, large and centred (~2s).
 * 2. A short pause.
 * 3. The face shrinks and glides to its place on the home page (FLIP).
 * 4. The rest of the page slides and fades in.
 *
 * The logo is the real home-page element: it starts transformed to the intro
 * position and animates back to `transform: none`, so the end state is simply the
 * page as laid out by CSS. Any click, key press, scroll or resize skips to the end.
 */

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
const EASE_DRAW = 'cubic-bezier(0.45, 0, 0.2, 1)';

/** Intro size of the face: 200px, but never more than half the screen width. */
const introSize = (vw: number) => Math.min(200, vw * 0.5);

// Timeline (ms).
const T = {
  drawTotal: 2000, // whole drawing, first stroke to last
  drawDuration: 900, // each stroke
  hold: 1000, // pause once drawn
  moveDuration: 950,
  revealOverlap: 250, // page starts appearing this long before the face lands
  revealStagger: 90,
  revealDuration: 700,
};

export async function playIntro() {
  const root = document.documentElement;
  const logo = document.querySelector<HTMLElement>('.hero-logo');
  if (!logo) return root.removeAttribute('data-intro');

  try {
    sessionStorage.setItem('intro-seen', '1');
  } catch {
    /* private mode: the intro may replay, which is fine */
  }

  const paths = [...logo.querySelectorAll<SVGPathElement>('path')];
  const reveals = [...document.querySelectorAll<HTMLElement>('.reveal')];

  // Home position (no transform applied yet) → centre of the screen.
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const L = logo.getBoundingClientRect();
  const from = `translate(${vw / 2 - (L.left + L.width / 2)}px, ${vh / 2 - (L.top + L.height / 2)}px) scale(${introSize(vw) / L.width})`;
  logo.style.transform = from;

  const anims: Animation[] = [];
  const add = (a: Animation) => (anims.push(a), a);

  // 1. Draw the face.
  const stagger = paths.length > 1 ? (T.drawTotal - T.drawDuration) / (paths.length - 1) : 0;
  paths.forEach((path, i) => {
    const length = path.getTotalLength();
    path.style.strokeDasharray = `${length}`;
    add(
      path.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], {
        duration: T.drawDuration,
        delay: i * stagger,
        easing: EASE_DRAW,
        fill: 'both',
      }),
    );
  });

  root.setAttribute('data-intro', 'play');

  // 2–3. Pause, then move to the home position.
  const moveAt = T.drawTotal + T.hold;
  add(
    logo.animate([{ transform: from }, { transform: 'none' }], {
      duration: T.moveDuration,
      delay: moveAt,
      easing: EASE_IN_OUT,
      fill: 'forwards',
    }),
  );

  // 4. Everything else slides and fades in.
  const revealAt = moveAt + T.moveDuration - T.revealOverlap;
  reveals.forEach((el, i) =>
    add(
      el.animate(
        [
          { opacity: 0, transform: 'translateY(12px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: T.revealDuration, delay: revealAt + i * T.revealStagger, easing: EASE_OUT, fill: 'both' },
      ),
    ),
  );

  // Skip on any intent to interact.
  const skip = () => anims.forEach((a) => a.finish());
  const events = ['pointerdown', 'keydown', 'wheel', 'touchmove', 'resize'] as const;
  events.forEach((e) => window.addEventListener(e, skip, { passive: true }));

  await Promise.allSettled(anims.map((a) => a.finished));

  // Hand back to plain CSS.
  events.forEach((e) => window.removeEventListener(e, skip));
  root.removeAttribute('data-intro');
  logo.style.transform = '';
  paths.forEach((p) => (p.style.strokeDasharray = ''));
  anims.forEach((a) => a.cancel());
}
