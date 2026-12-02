/**
 * Ledger Stax onboarding, in flow order (exported from Figma).
 * `tap` is where the animated finger presses on that screen, as fractions of
 * the device image (x, y); omit it for the last screen.
 */
import type { ImageMetadata } from 'astro';

const files = import.meta.glob<{ default: ImageMetadata }>('./*.png', { eager: true });
const src = (n: number) => files[`./${String(n).padStart(2, '0')}.png`].default;

const CONTINUE: [number, number] = [0.48, 0.9];

const steps: { alt: string; tap?: [number, number] }[] = [
  { alt: 'Welcome: Ledger Stax, the most trusted place for your digital assets', tap: CONTINUE },
  { alt: 'Ledger Stax generates and stores your private keys', tap: CONTINUE },
  { alt: 'These keys give you ownership and control over your crypto and NFTs', tap: CONTINUE },
  { alt: 'Use Ledger Stax with the Ledger Live app to create and sign transactions', tap: CONTINUE },
  { alt: 'Set up Ledger Stax with Ledger Live Mobile or Desktop', tap: [0.55, 0.46] },
  { alt: 'Give your Ledger Stax a unique name', tap: [0.48, 0.79] },
  { alt: 'Typing the name “Lily’s Crypto”', tap: [0.48, 0.45] },
  { alt: 'Choose a 4 to 8 digit PIN', tap: CONTINUE },
  { alt: 'Entering the PIN on the keypad', tap: [0.8, 0.89] },
  { alt: 'PIN set', tap: CONTINUE },
  { alt: 'Choose how to set up this Ledger Stax', tap: CONTINUE },
  { alt: 'Set up as a new Ledger, or restore', tap: [0.55, 0.45] },
  { alt: 'Your Ledger Stax will generate a 24-word Secret Recovery Phrase', tap: CONTINUE },
  { alt: 'The Secret Recovery Phrase backs up all your private keys', tap: CONTINUE },
  { alt: 'It is your only way to access your assets if the device is lost or broken', tap: CONTINUE },
  { alt: 'Anyone who knows it can steal your assets: never photograph or store it digitally', tap: [0.48, 0.88] },
  { alt: 'Write down words 1 to 6', tap: [0.48, 0.88] },
  { alt: 'Write down words 7 to 12', tap: [0.48, 0.88] },
  { alt: 'Write down words 13 to 18', tap: [0.48, 0.88] },
  { alt: 'Write down words 19 to 24', tap: [0.48, 0.88] },
  { alt: 'Confirm all 24 words are written correctly', tap: [0.48, 0.79] },
  { alt: 'Select word number 1', tap: [0.48, 0.88] },
  { alt: 'Select word number 24', tap: [0.48, 0.75] },
  { alt: 'Secret Recovery Phrase confirmed', tap: CONTINUE },
  { alt: 'Your Secret Recovery Phrase is for your eyes only', tap: CONTINUE },
  { alt: 'Don’t share it', tap: CONTINUE },
  { alt: 'Don’t lose it', tap: CONTINUE },
  { alt: 'Now you’re in control' },
];

export const onboarding = steps.map((s, i) => ({ ...s, src: src(i + 1) }));
