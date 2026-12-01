/**
 * Intro sequence for the home page.
 *
 * 1. The face draws itself, stroke by stroke.
 * 2. The name and title drop in letter by letter.
 * 3. The title leaves, letter by letter.
 * 4. The face and name shrink and glide to their places on the home page (FLIP).
 * 5. The rest of the page slides and fades in.
 *
 * The logo and name are the real home-page elements: they start transformed to the
 * intro layout and animate back to `transform: none`, so the end state is simply the
 * page as laid out by CSS. Any click, key press, scroll or resize skips to the end.
 */

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';
const EASE_DRAW = 'cubic-bezier(0.45, 0, 0.2, 1)';

// Sizes from the Figma intro frame.
const LOGO_INTRO_SIZE = 100; // px (64px on the home page)
const NAME_SCALE = 2; // 32px on the intro, 16px on the home page
const GAP_LOGO_NAME = 20;
const GAP_NAME_TITLE = 16;

// Timeline (ms).
const T = {
  drawStagger: 140,
  drawDuration: 650,
  nameIn: 450,
  titleIn: 750,
  letterStagger: 28,
  letterDuration: 600,
  titleOut: 2250,
  move: 2500,
  moveDuration: 950,
  reveal: 3250,
  revealStagger: 90,
  revealDuration: 700,
};

export async function playIntro() {
  const root = document.documentElement;
  const logo = document.querySelector<HTMLElement>('.hero-logo');
  const name = document.querySelector<HTMLElement>('.name');
  const title = document.querySelector<HTMLElement>('.intro-subtitle');
  if (!logo || !name || !title) return root.removeAttribute('data-intro');

  try {
    sessionStorage.setItem('intro-seen', '1');
  } catch {
    /* private mode: the intro may replay, which is fine */
  }

  // Measure with the real font, or the name would land in the wrong place.
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);

  const paths = [...logo.querySelectorAll<SVGPathElement>('path')];
  const nameChars = [...name.querySelectorAll<HTMLElement>('.char')];
  const titleChars = [...title.querySelectorAll<HTMLElement>('.char')];
  const reveals = [...document.querySelectorAll<HTMLElement>('.reveal')];

  // --- Where things sit on the home page (no transforms applied yet) ---
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const L = logo.getBoundingClientRect();
  const N = name.getBoundingClientRect();
  const titleHeight = title.getBoundingClientRect().height;

  // --- Where they sit in the intro: one centred column, as in Figma ---
  const nameIntroHeight = N.height * NAME_SCALE;
  const total = LOGO_INTRO_SIZE + GAP_LOGO_NAME + nameIntroHeight + GAP_NAME_TITLE + titleHeight;
  const top = Math.max(0, (vh - total) / 2);
  const logoCenterY = top + LOGO_INTRO_SIZE / 2;
  const nameCenterY = top + LOGO_INTRO_SIZE + GAP_LOGO_NAME + nameIntroHeight / 2;
  const titleTop = top + LOGO_INTRO_SIZE + GAP_LOGO_NAME + nameIntroHeight + GAP_NAME_TITLE;

  const logoFrom = `translate(${vw / 2 - (L.left + L.width / 2)}px, ${logoCenterY - (L.top + L.height / 2)}px) scale(${LOGO_INTRO_SIZE / L.width})`;
  const nameFrom = `translate(${vw / 2 - (N.left + N.width / 2)}px, ${nameCenterY - (N.top + N.height / 2)}px) scale(${NAME_SCALE})`;

  logo.style.transform = logoFrom;
  name.style.transform = nameFrom;
  name.style.fontWeight = '400';
  title.style.top = `${titleTop}px`;

  const anims: Animation[] = [];
  const add = (a: Animation) => (anims.push(a), a);

  // 1. Draw the face.
  paths.forEach((path, i) => {
    const length = path.getTotalLength();
    path.style.strokeDasharray = `${length}`;
    add(
      path.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], {
        duration: T.drawDuration,
        delay: i * T.drawStagger,
        easing: EASE_DRAW,
        fill: 'both',
      }),
    );
  });

  // 2. Letters drop in.
  const dropIn = (chars: HTMLElement[], start: number) =>
    chars.forEach((ch, i) =>
      add(
        ch.animate(
          [
            { opacity: 0, transform: 'translateY(-0.6em)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: T.letterDuration, delay: start + i * T.letterStagger, easing: EASE_OUT, fill: 'both' },
        ),
      ),
    );
  dropIn(nameChars, T.nameIn);
  dropIn(titleChars, T.titleIn);

  root.setAttribute('data-intro', 'play');

  // 3. The title leaves.
  titleChars.forEach((ch, i) =>
    add(
      ch.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateY(0.6em)' },
        ],
        { duration: 380, delay: T.titleOut + i * 14, easing: 'cubic-bezier(0.55, 0, 1, 0.45)', fill: 'forwards' },
      ),
    ),
  );

  // 4. Face and name move to their home positions.
  add(
    logo.animate([{ transform: logoFrom }, { transform: 'none' }], {
      duration: T.moveDuration,
      delay: T.move,
      easing: EASE_IN_OUT,
      fill: 'forwards',
    }),
  );
  add(
    name.animate(
      [
        { transform: nameFrom, fontWeight: 400 },
        { transform: 'none', fontWeight: 500 },
      ],
      { duration: T.moveDuration, delay: T.move, easing: EASE_IN_OUT, fill: 'forwards' },
    ),
  );

  // 5. Everything else slides and fades in.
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

  await Promise.allSettled(anims.map((a) => a.finished));

  // Hand back to plain CSS.
  events.forEach((e) => window.removeEventListener(e, skip));
  root.removeAttribute('data-intro');
  logo.style.transform = '';
  name.style.transform = '';
  name.style.fontWeight = '';
  title.style.top = '';
  paths.forEach((p) => (p.style.strokeDasharray = ''));
  anims.forEach((a) => a.cancel());
}
