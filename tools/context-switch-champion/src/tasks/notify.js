// Notification Ninja. The tag on each notification decides the right call; the rules card
// is always on screen. Text is fictional: no real companies, people or conversations.
import { pick, weighted } from '../core/rng.js';

export const RULE_CARD = [
  { action: 'now', label: 'Now', what: 'Incidents, and approvals due in under 10 min' },
  { action: 'later', label: 'Later', what: 'AI drafts, questions, reminders, approvals due later' },
  { action: 'dismiss', label: 'Dismiss', what: 'FYI, reactions, newsletters' },
];
const K = {
  incident: { action: 'now', sender: ['Ops alerts', 'Status bot', 'On-call pager'], tag: () => 'Incident', text: ['Checkout errors are spiking in production.', 'Login is failing for some users.', 'Payment webhook has failed since 10:42.', 'The status page just turned red.'] },
  approvalNow: { action: 'now', sender: ['Legal', 'Finance', 'Release train'], tag: (r) => `Approval · due in ${2 + Math.floor(r() * 7)} min`, text: ['Contract change needs your sign-off.', 'The release needs your approval to ship.', 'Budget request closes very soon.'] },
  aidraft: { action: 'later', sender: ['Agent: Scribe', 'Agent: Atlas', 'Agent: Relay'], tag: () => 'AI agent · draft ready', text: ['Your AI agent has finished. Your other AI agent has also finished.', 'Summary drafted. Please review ASAP.', 'Release notes are ready for review.', 'I made 14 slides. You asked for 3.'] },
  question: { action: 'later', sender: ['Team chat', 'Design', 'Product'], tag: () => 'Question · no deadline', text: ['Quick question. It’s never a quick question.', 'Can you look at slide 7 when you get a chance?', 'Thoughts on the roadmap doc? No rush.'] },
  reminder: { action: 'later', sender: ['Calendar'], tag: () => 'Reminder · later today', text: ['Meeting about reducing meetings.', 'Sync about the other sync.', 'Planning session for the planning session.'] },
  approvalLater: { action: 'later', sender: ['Finance', 'Procurement'], tag: () => 'Approval · due Friday', text: ['Please approve the new team mugs.', 'Annual software renewal needs a yes.'] },
  fyi: { action: 'dismiss', sender: ['Office', 'Wiki', 'IT'], tag: () => 'FYI · no ask', text: ['The office plants have been watered.', 'The wiki has a new homepage. Again.', 'Reminder that reminders exist.'] },
  reaction: { action: 'dismiss', sender: ['Team chat'], tag: () => 'Reaction', text: ['Someone reacted to your message.', 'Your comment got a thumbs-up.', 'Three people said “+1”.'] },
  newsletter: { action: 'dismiss', sender: ['Newsletter'], tag: () => 'Newsletter', text: ['This week in synergy.', '10 prompts that will change your life.', 'Your weekly digest of digests.'] },
};
const BY_ACTION = { now: ['incident', 'approvalNow'], later: ['aidraft', 'question', 'reminder', 'approvalLater'], dismiss: ['fyi', 'reaction', 'newsletter'] };
export function makeNote(r, mix) {
  const action = weighted(r, mix); const kind = pick(r, BY_ACTION[action]); const k = K[kind];
  return { kind, action, critical: action === 'now', sender: pick(r, k.sender), tag: k.tag(r), text: pick(r, k.text) };
}
export const BOSS_LINES = ['URGENT!!!', 'Per my last message', 'Bumping this ↑', 'Circling back', 'ASAP pls', 'Top priority', 'Need this yesterday'];
export function explain(n) {
  if (n.action === 'now') return `“${n.tag}” means now: it can’t wait.`;
  if (n.action === 'later') return `“${n.tag}” has an ask but no rush: later.`;
  return `“${n.tag}” has nothing to do: dismiss it.`;
}
