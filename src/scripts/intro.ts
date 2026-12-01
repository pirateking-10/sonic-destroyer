/**
 * Intro sequence for the home page.
 *
 * 1. The face appears in the centre of the screen.
 * 2. It nods slowly and blinks once, like a calm smile.
 * 3. It settles, then fades out.
 * 4. The home page slides and fades in.
 *
 * Any click, key press, scroll or resize skips to the end.
 */

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_IN_OUT = 'cubic-bezier(0.45, 0, 0.55, 1)';

// Stroke order in the artwork (see Logo.astro).
const MOUTH = 0;
const EYES = [1, 2];

// Timeline (ms).
const T = {
  appear: 0,
  appearDuration: 700,
  nod: 600, // starts while it is still settling in
  nodDuration: 2200,
  blink: 1500, // at the bottom of the nod
  blinkDuration: 320,
  fadeOut: 3100,
  fadeOutDuration: 450,
  reveal: 3500,
  revealStagger: 90,
  revealDuration: 700,
};

export function playIntro() {
  const root = document.documentElement;
  const overlay = document.querySelector<HTMLElement>('.intro');
  const face = overlay?.querySelector<SVGSVGElement>('svg');
  if (!overlay || !face) return root.removeAttribute('data-intro');

  try {
    sessionStorage.setItem('intro-seen', '1');
  } catch {
    /* private mode: the intro may replay, which is fine */
  }

  const paths = [...face.querySelectorAll<SVGPathElement>('path')];
  const reveals = [...document.querySelectorAll<HTMLElement>('.reveal')];
  const anims: Animation[] = [];
  const add = (a: Animation) => (anims.push(a), a);

  // Pivot the head around the neck; scale eyes and mouth around their own centres.
  face.style.transformOrigin = '45% 95%';
  paths.forEach((p) => {
    p.style.transformBox = 'fill-box';
    p.style.transformOrigin = 'center';
  });

  root.setAttribute('data-intro', 'play');

  // 1. Appear.
  add(
    face.animate(
      [
        { opacity: 0, scale: '0.94' },
        { opacity: 1, scale: '1' },
      ],
      { duration: T.appearDuration, delay: T.appear, easing: EASE_OUT, fill: 'both' },
    ),
  );

  // 2. One slow, gentle nod: down, a touch past centre on the way up, settle.
  add(
    face.animate(
      [
        { rotate: '0deg', translate: '0 0' },
        { rotate: '5deg', translate: '0 1.5%', offset: 0.42 },
        { rotate: '-1deg', translate: '0 -0.3%', offset: 0.78 },
        { rotate: '0deg', translate: '0 0' },
      ],
      { duration: T.nodDuration, delay: T.nod, easing: EASE_IN_OUT, fill: 'both' },
    ),
  );

  // Blink: the closed eyes squeeze a little, once.
  EYES.forEach((i) => {
    const eye = paths[i];
    if (!eye) return;
    add(
      eye.animate(
        [
          { scale: '1 1' },
          { scale: '1.04 0.55', offset: 0.4 },
          { scale: '1 1' },
        ],
        { duration: T.blinkDuration, delay: T.blink, easing: EASE_IN_OUT, fill: 'both' },
      ),
    );
  });

  // The smile widens slightly with the blink, then relaxes.
  const mouth = paths[MOUTH];
  if (mouth) {
    add(
      mouth.animate(
        [
          { scale: '1 1' },
          { scale: '1.06 1.12', offset: 0.5 },
          { scale: '1 1' },
        ],
        { duration: 1400, delay: T.blink - 300, easing: EASE_IN_OUT, fill: 'both' },
      ),
    );
  }

  // 3. Fade out.
  add(
    overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: T.fadeOutDuration,
      delay: T.fadeOut,
      easing: 'ease-in',
      fill: 'forwards',
    }),
  );

  // 4. The home page slides and fades in.
  reveals.forEach((el, i) =>
    add(
      el.animate(
        [
          { opacity: 0, transform: 'translateY(12px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: T.revealDuration, delay: T.reveal + i * T.revealStagger, easing: EASE_OUT, fill: 'both' },
      ),
    ),
  );

  // Skip on any intent to interact.
  const skip = () => anims.forEach((a) => a.finish());
  const events = ['pointerdown', 'keydown', 'wheel', 'touchmove', 'resize'] as const;
  events.forEach((e) => window.addEventListener(e, skip, { passive: true }));

  Promise.allSettled(anims.map((a) => a.finished)).then(() => {
    // Hand back to plain CSS.
    events.forEach((e) => window.removeEventListener(e, skip));
    root.removeAttribute('data-intro');
    anims.forEach((a) => a.cancel());
  });
}
