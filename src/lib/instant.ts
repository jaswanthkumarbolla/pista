import type { Reply } from './chat';
import type { Draft, Mood, Slot } from './types';

// Replies the phone can give on its own, with no wait and nothing sent anywhere.

const norm = (s: string) => s.toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const SLOTS: Slot[] = ['breakfast', 'lunch', 'snack', 'dinner'];

const YES = /^(yes|yeah|yep|yup|ya|haan|ha|han|ok|okay|okk|sure|please|pls|do it|go ahead|sounds good|perfect|correct|right|thats right|that s right|log|add|save|note|put)\b/;
const SAVE = /\b(log|add|save|note|put|track)\b/;
const OTHER_FOOD = /\d|\b(and|with|also|plus|but|actually|instead|only|half|more|less|not|no|nope)\b/;

const word = (s: string) => SLOTS.find((x) => new RegExp(`\\b${x}\\b`).test(s));
const reply = (say: string, extra: Partial<Reply> = {}): Reply => ({ say, lang: 'en', help: false, door: 'none', mood: '', craving: null, meal: null, ...extra });

/** "Yes", "log it", "add this to lunch": saves the meal already on the table. Anything that changes it goes to the AI. */
function logPending(s: string, pending?: Draft): Reply | null {
  if (!pending || s.split(' ').length > 16 || OTHER_FOOD.test(s)) return null;
  if (!YES.test(s) && !SAVE.test(s)) return null;
  const slot = word(s) ?? pending.slot;
  const { target, ...rest } = pending;
  return reply(pick([`Done, it is in your ${slot}.`, `Added to your ${slot}.`, `Saved in your ${slot}.`]), { meal: { action: 'log', target: target ?? '', ...rest, slot } });
}

const HELLO = /^(hi|hii+|hello|hey|heyy+|yo|hola|namaste|good (morning|afternoon|evening)|sup|whats up|wassup)( pista| there| buddy)?$/;
const THANKS = /^(thanks|thank you|thx|ty|tysm|thank u|cool thanks|ok thanks|okay thanks|nice|great|awesome|cool)( pista| so much| a lot)?$/;
const BYE = /^(bye|goodbye|good night|gn|see you|see ya|later|cya)( pista)?$/;

const MOOD_LINE: Record<Mood, string[]> = {
  bright: ['Look at you, all lit up. What made today a good one?', 'A bright day. I will soak it up like sunshine on a branch.'],
  okay: ['Okay is a perfectly good place to be. Anything on your mind?', 'Noted. A steady day is underrated.'],
  tired: ['Tired days deserve kindness. Have you eaten something warm today?', 'I hear you. Go easy today, even on yourself.'],
  stressed: ['That sounds heavy. Want to take a slow minute to breathe with me?', 'Tense days are hard. I am right here. What is weighing on you?'],
  low: ['I am sorry today feels low. You do not have to fix it right now. Want to tell me about it?', 'Low days happen, and they pass. I am here if you want to talk.'],
};

/** The mood buttons in the chat. */
export const moodReply = (m: Mood): Reply =>
  reply(pick(MOOD_LINE[m]), { mood: m, door: m === 'stressed' ? 'breathe' : 'none' });

export function instant(raw: string, pending?: Draft): Reply | null {
  const s = norm(raw);
  if (!s) return null;
  const logged = logPending(s, pending);
  if (logged) return logged;
  if (HELLO.test(s)) return reply(pick(['Hey you. What are we eating, or how are we feeling?', 'Hello! Tell me what you ate, or how today is going.', 'Hi. I was just blending in with a leaf. What is up?']));
  if (THANKS.test(s)) return reply(pick(['Anytime.', 'Always here.', 'Happy to help. That is what tails are for.']));
  if (BYE.test(s)) return reply(pick(['See you soon. I will keep your branch warm.', 'Bye for now. Look after yourself.']));
  return null;
}
