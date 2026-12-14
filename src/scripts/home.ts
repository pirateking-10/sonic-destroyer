/**
 * Home page sequence (v2).
 *
 * "intro" (first visit this session):
 *   1. "Aamir Zoomkawala" and "Product designer" drop in letter by letter (as on jashsak.com).
 *   2. The title and every letter but the A and the Z vanish in a soft "poof".
 *   3. At the same time, A and Z glide together into "AZ"; it rests mid-screen,
 *      then eases up into the header.
 *   4. The screen switches on like an old TV: a bright line, opening to the full
 *      screen, then the glow fades and the content appears.
 *   5. The project cards land like stickers, one after another.
 * "quick" (later visits): steps 4–5 only.
 *
 * Any click, key press, scroll or resize skips to the end.
 */

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_OUT_SOFT = 'cubic-bezier(0.16, 1, 0.3, 1)'; // long, gentle settle
const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
const SETTLE = 'cubic-bezier(0.34, 1.45, 0.64, 1)';

export async function playHome(mode: 'intro' | 'quick') {
  const root = document.documentElement;
  const q = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
  const qa = <T extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];

  const screen = q('[data-screen]');
  const glow = q('.tv-glow');
  const az = q('.az');
  if (!screen || !glow || !az) return root.removeAttribute('data-home');

  try {
    sessionStorage.setItem('home-intro-seen', '1');
  } catch {
    /* private mode */
  }

  const anims: Animation[] = [];
  const add = (a: Animation) => (anims.push(a), a);
  let skipped = false;
  const skip = () => {
    skipped = true;
    anims.forEach((a) => a.finish());
  };
  const events = ['pointerdown', 'keydown', 'wheel', 'touchmove', 'resize'] as const;
  events.forEach((e) => window.addEventListener(e, skip, { passive: true }));
  const wait = (ms: number) => new Promise<void>((r) => (skipped ? r() : setTimeout(r, ms)));

  // Measure with the real fonts.
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);

  let t = 0; // timeline cursor (ms)

  if (mode === 'intro') {
    const nameChars = qa('.intro-name .char');
    const titleChars = qa('.intro-title .char');
    const keepA = q('.intro-name .keep-a')!;
    const keepZ = q('.intro-name .keep-z')!;
    const drop = nameChars.filter((c) => c !== keepA && c !== keepZ);

    // 1. Letters drop in.
    const dropIn = (chars: HTMLElement[], start: number, stagger: number) =>
      chars.forEach((ch, i) =>
        add(
          ch.animate(
            [
              { opacity: 0, transform: 'translateY(-0.45em)', filter: 'blur(3px)' },
              { opacity: 1, transform: 'none', filter: 'blur(0)' },
            ],
            { duration: 1100, delay: start + i * stagger, easing: EASE_OUT_SOFT, fill: 'both' },
          ),
        ),
      );
    dropIn(nameChars, 150, 45);
    dropIn(titleChars, 750, 24);

    // 2. Everything but A and Z vanishes: each letter swells slightly, blurs and fades,
    //    in a loose, slightly random order — a soft "poof".
    t = 2900;
    const poof = (chars: HTMLElement[], start: number, spread: number) =>
      chars.forEach((ch) =>
        add(
          ch.animate(
            [
              { opacity: 1, transform: 'none', filter: 'blur(0)' },
              { opacity: 0, transform: 'scale(1.35)', filter: 'blur(6px)' },
            ],
            { duration: 520, delay: start + Math.random() * spread, easing: EASE_OUT, fill: 'forwards' },
          ),
        ),
      );
    poof(titleChars, t, 160);
    poof(drop, t, 260);

    // 3. A and Z come together at the centre, then rise into the header's "AZ".
    const headA = q('.az-a')!.getBoundingClientRect();
    const headZ = q('.az-z')!.getBoundingClientRect();
    const a = keepA.getBoundingClientRect();
    const z = keepZ.getBoundingClientRect();
    const lift = a.top - headA.top; // how far the pair is below the header
    const meetA = `translate(${headA.left - a.left}px, 0px)`;
    const meetZ = `translate(${headZ.left - z.left}px, 0px)`;
    const homeA = `translate(${headA.left - a.left}px, ${-lift}px)`;
    const homeZ = `translate(${headZ.left - z.left}px, ${-lift}px)`;
    // A and Z glide together while the other letters vanish, in one movement;
    // "AZ" rests in the middle, then eases up into the header.
    const MEET = 900; // glide together
    const HOLD = 700; // pause on "AZ"
    const RISE = 1000; // ease up
    const meetAt = t;
    const riseAt = meetAt + MEET + HOLD;
    for (const [el, meet, home] of [
      [keepA, meetA, homeA],
      [keepZ, meetZ, homeZ],
    ] as const) {
      add(
        el.animate([{ transform: 'none' }, { transform: meet }], {
          duration: MEET,
          delay: meetAt,
          easing: EASE_IN_OUT,
          fill: 'both',
        }),
      );
      add(
        el.animate([{ transform: meet }, { transform: home }], {
          duration: RISE,
          delay: riseAt,
          easing: EASE_OUT_SOFT,
          fill: 'forwards',
        }),
      );
    }
    t = riseAt + RISE;
    await wait(t);
    // Hand over to the real header logo.
    az.style.opacity = '1';
    root.setAttribute('data-home', 'quick');
    t = 0;
  } else {
    t = 150;
  }

  // 4. The TV switches on: a bright line opens across, then down, then the glow fades.
  const tvAt = t + (mode === 'intro' ? 100 : 0);
  add(
    screen.animate(
      [
        { clipPath: 'inset(calc(50% - 1px) 50% calc(50% - 1px) 50% round 2px)', offset: 0 },
        { clipPath: 'inset(calc(50% - 1px) 0% calc(50% - 1px) 0% round 2px)', offset: 0.35 },
        { clipPath: 'inset(0% 0% 0% 0% round 40px)', offset: 1 },
      ],
      { duration: 750, delay: tvAt, easing: EASE_IN_OUT, fill: 'both' },
    ),
  );
  add(
    glow.animate(
      [
        { opacity: 1, offset: 0 },
        { opacity: 0.85, offset: 0.4 },
        { opacity: 0 },
      ],
      { duration: 1100, delay: tvAt, easing: 'ease-out', fill: 'both' },
    ),
  );

  // Content comes up as the picture "warms up".
  const contentAt = tvAt + 650;
  qa('.tv-content').forEach((el) =>
    add(
      el.animate(
        [
          { opacity: 0, filter: 'blur(8px) brightness(1.6)', transform: 'scale(1.02)' },
          { opacity: 1, filter: 'blur(0) brightness(1)', transform: 'none' },
        ],
        { duration: 800, delay: contentAt, easing: EASE_OUT, fill: 'both' },
      ),
    ),
  );
  qa('.reveal-ui').forEach((el) =>
    add(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: contentAt, easing: 'ease', fill: 'both' })),
  );

  // 5. Stickers land: a touch larger and more tilted, then pressed down into place.
  qa('.card').forEach((card, i) =>
    add(
      card.animate(
        [
          { opacity: 0, transform: 'translateY(-10px) scale(1.06)' },
          { opacity: 1, transform: 'none', offset: 0.7 },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 700, delay: contentAt + 350 + i * 140, easing: SETTLE, fill: 'both' },
      ),
    ),
  );

  if (skipped) anims.forEach((a) => a.finish());
  await Promise.allSettled(anims.map((a) => a.finished));

  // Hand back to plain CSS.
  events.forEach((e) => window.removeEventListener(e, skip));
  root.removeAttribute('data-home');
  az.style.opacity = '';
  anims.forEach((a) => a.cancel());
}
