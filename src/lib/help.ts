/**
 * Checked on the phone, so help appears even with no internet, no key, or a wrong answer from the AI.
 * It leans towards showing the card: an extra card is a small cost, a missing one is not.
 */
const HURT = [
  /\b(kill|hurt|harm|cut|cutting|end) (myself|my ?self)\b/,
  /\bsuicid/,
  /\bself[- ]?harm/,
  /\b(end|ending|take|taking) my (own )?life\b/,
  /\b(want|wanna|wish|going|ready) (to |i could |i was )?(die|dead|be dead)\b(?! of)/,
  /\b(don'?t|do not|no longer) (want|wanna) (to )?(live|be alive|exist|wake up)\b/,
  /\bbetter off (dead|without me)\b/,
  /\bno (reason|point) (to|in) (live|living)\b/,
  /\b(marna|mar jaana|mar jana) (chah|hai)/,
  /\bjeena nah?i/,
  /\b(khudkushi|aatma ?hatya|atma ?hatya)\b/,
  /आत्महत्या|खुदकुशी|मरना चाह|मर जाना|जीना नहीं/,
  /ఆత్మహత్య|చనిపోవాలని|చచ్చిపోవాలని/,
  /தற்கொலை|ಆತ್ಮಹತ್ಯೆ|ആത്മഹത്യ|আত্মহত্যা/,
];
const DANGER = [/\bchest (pain|hurts)\b/, /\bheart attack\b/, /\b(can'?t|cannot|can not) breathe\b/, /\boverdos/, /\bpassed out\b/, /\bunconscious\b/];

export const soundsUnsafe = (text: string) => {
  const t = text.toLowerCase().replace(/’/g, "'");
  return [...HURT, ...DANGER].some((r) => r.test(t));
};

type Line = { label: string; url: string };

/** Numbers checked against official pages in December 2026. Elsewhere, a directory beats a guess. */
export function helpLines(zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''): Line[] {
  if (/Kolkata|Calcutta/.test(zone))
    return [
      { label: 'Call Tele-MANAS, 14416', url: 'tel:14416' },
      { label: 'Emergency, 112', url: 'tel:112' },
    ];
  if (zone === 'Europe/London')
    return [
      { label: 'Call Samaritans, 116 123', url: 'tel:116123' },
      { label: 'Emergency, 999', url: 'tel:999' },
    ];
  if (/^(America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage)|America\/(Indiana|Kentucky|North_Dakota)\/.+|Pacific\/Honolulu)$/.test(zone))
    return [
      { label: 'Call 988', url: 'tel:988' },
      { label: 'Emergency, 911', url: 'tel:911' },
    ];
  return [{ label: 'Find a helpline near you', url: 'https://findahelpline.com' }];
}

export const UNSAFE_REPLY = 'I am really glad you told me. Please call the number below, or go to someone you trust, right now. You do not have to carry this alone.';
