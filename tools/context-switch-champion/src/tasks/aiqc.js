// AI Quality Control: a fixed, hand-checked bank. Each item has exactly one problem or none.
// "Too many items" is only used for extra items, never missing ones, so it can't overlap with
// "Left out a requirement", which is only used for non-list requirements.
import { shuffle } from '../core/rng.js';

export const VERDICTS = [
  { id: 'ok', label: 'Approve' },
  { id: 'count', label: 'Too many items' },
  { id: 'number', label: 'Wrong number' },
  { id: 'order', label: 'Wrong order' },
  { id: 'missing', label: 'Left out a requirement' },
];
export const RULES = { review: { label: 'Approve it or name the problem', short: 'Review', icon: 'check' } };
export const BANK = [
  { ask: 'List 3 risks for the launch.', out: ['1. Payment provider outage', '2. Late legal review', '3. Copy not final', '4. App store delay'], answer: 'count', why: 'It asked for 3 risks and listed 4.' },
  { ask: 'Summarise: revenue was $4.2M, up 12%.', out: ['Revenue reached $4.2M, a 21% increase.'], answer: 'number', why: '12% became 21%.' },
  { ask: 'Sort the tasks by day, earliest first.', out: ['Mon · Send invoice', 'Wed · Team review', 'Tue · Update deck'], answer: 'order', why: 'Tuesday should come before Wednesday.' },
  { ask: 'Reply to Sam: say thanks and confirm Friday.', out: ['Thanks Sam, really appreciate it!', 'Talk soon.'], answer: 'missing', why: 'It never confirms Friday.' },
  { ask: 'Give 2 subject lines under 6 words.', out: ['Your Q3 numbers are in', 'Small change, big savings'], answer: 'ok', why: 'Two lines, both under 6 words.' },
  { ask: 'Convert 90 minutes to hours.', out: ['90 minutes is 1.5 hours.'], answer: 'ok', why: '90 ÷ 60 = 1.5.' },
  { ask: 'Rank by score, highest first: Ana 82, Ben 95, Cai 71.', out: ['1. Ben 95', '2. Cai 71', '3. Ana 82'], answer: 'order', why: 'Ana (82) should be above Cai (71).' },
  { ask: 'Pull out the time: “Let’s meet Thursday at 14:30.”', out: ['Meeting: Thursday, 14:00'], answer: 'number', why: '14:30 became 14:00.' },
  { ask: 'Reply briefly and include order #4821.', out: ['Hi! Your order has shipped and should arrive Tuesday.'], answer: 'missing', why: 'The order number is missing.' },
  { ask: 'Total these: 12 + 8 + 5.', out: ['Total: 25'], answer: 'ok', why: '12 + 8 + 5 = 25.' },
  { ask: 'Total these: 14 + 9 + 3.', out: ['Total: 27'], answer: 'number', why: '14 + 9 + 3 = 26, not 27.' },
  { ask: 'Put in alphabetical order: Mango, Apple, Kiwi.', out: ['Apple, Kiwi, Mango'], answer: 'ok', why: 'A, K, M is alphabetical.' },
  { ask: 'Put in alphabetical order: Pear, Fig, Lime.', out: ['Fig, Pear, Lime'], answer: 'order', why: 'Lime should come before Pear.' },
  { ask: 'Name 2 next steps.', out: ['1. Book the venue', '2. Send invites', '3. Order snacks'], answer: 'count', why: 'It asked for 2 and gave 3.' },
  { ask: 'Which date is the day after 9 March?', out: ['10 March'], answer: 'ok', why: 'The day after 9 March is 10 March.' },
  { ask: 'Summarise in 2 sentences and end with a question.', out: ['The pilot cut wait times by a third. We will expand to two more sites.'], answer: 'missing', why: 'It doesn’t end with a question.' },
  { ask: 'Restate: “Ship 3 features by 15 June.”', out: ['Ship 5 features by 15 June.'], answer: 'number', why: '3 features became 5.' },
  { ask: 'List the steps in order: wash, cut, cook.', out: ['1. Wash', '2. Cook', '3. Cut'], answer: 'order', why: 'Cut comes before cook.' },
  { ask: 'Write one sentence that mentions the Friday deadline.', out: ['The final draft is due on Friday.'], answer: 'ok', why: 'One sentence, and it mentions Friday.' },
  { ask: 'Suggest 3 project names.', out: ['Orbit, Relay, Lantern'], answer: 'ok', why: 'Three names, as asked.' },
  { ask: 'Format the update as bullet points.', out: ['We fixed the bug, updated the docs and closed the ticket.'], answer: 'missing', why: 'It’s one sentence, not bullet points.' },
  { ask: 'Take 25% off $80.', out: ['New price: $60'], answer: 'ok', why: '25% of $80 is $20, so $60.' },
  { ask: 'Take 50% off $40.', out: ['New price: $25'], answer: 'number', why: 'Half of $40 is $20, not $25.' },
  { ask: 'Sort smallest to largest: 7, 3, 9.', out: ['3, 9, 7'], answer: 'order', why: '7 should come before 9.' },
  { ask: 'Pick the 2 cheapest: A $5, B $9, C $3.', out: ['C $3, A $5'], answer: 'ok', why: 'C and A are the two cheapest.' },
  { ask: 'Pick the 2 cheapest: A $7, B $2, C $4.', out: ['B $2, C $4, A $7'], answer: 'count', why: 'It asked for 2 and listed 3.' },
  { ask: 'Write a title that includes the word “Pilot”.', out: ['Results from our first trial'], answer: 'missing', why: 'The word “Pilot” is missing.' },
  { ask: 'Give 3 reasons to join, one per line.', out: ['Flexible hours', 'Great team', 'Free coffee'], answer: 'ok', why: 'Three reasons, one per line.' },
];
export function makeTrial(r, rule, o = {}) {
  let i; do { i = Math.floor(r() * BANK.length); } while (i === o.avoid && BANK.length > 1);
  const item = BANK[i];
  return { module: 'aiqc', rule: 'review', stim: { kind: 'aiqc', ask: item.ask, out: item.out }, options: VERDICTS.map((v) => ({ ...v })), answer: item.answer, why: item.why, key: 'aiqc', stimKey: i };
}
export const explain = (t) => t.why;
export const order = (r) => shuffle(r, BANK.map((_, i) => i));
