// The extras you can switch off, so Lift can be just a logger. Every one is on until you say
// otherwise. Choices live on your account (auth user_metadata.lift_features, no table needed) with
// a copy on the device, so the app opens the same way offline. Off only hides a thing for you:
// nothing is deleted, and what you share with the crew is a separate setting.
export const FEATURES = [
  { id: 'feed', name: 'Crew feed', blurb: 'Everyone’s workouts and wins on the Log tab.' },
  { id: 'prs', name: 'PR celebrations', blurb: 'Crowns on sets, the PR flag while you type, gold days on the calendar.' },
  { id: 'recap', name: 'Weekly recap', blurb: 'Last week in a card on Monday.' },
  { id: 'quests', name: 'Weekly challenges', blurb: 'Small goals for the week, like “Set a PR”.' },
  { id: 'fun', name: 'Badges and fun comparisons', blurb: 'Clubs, medals and “about a small car” on Progress.' },
  { id: 'seasons', name: 'Seasons', blurb: 'Lifting over the same dates with the crew, goals and Wrapped.' },
  { id: 'year', name: 'Your Year', blurb: 'A level and points for the whole year.' },
  { id: 'holidays', name: 'Events and packs', blurb: 'The 12 Days of Liftsmas, Unfinished Business, feast days and stamp packs you can join.' },
];
export const isOn = (f, id) => !(f && f[id] === false);
// Every extra off: the plain logger. Everything on is just {}.
export const loggerOnly = () => Object.fromEntries(FEATURES.map(x => [x.id, false]));
export const allOff = f => FEATURES.every(x => !isOn(f, x.id));
// Only the switches that are off are kept, so a feature added later starts on for everyone.
export const tidy = f => Object.fromEntries(FEATURES.filter(x => !isOn(f, x.id)).map(x => [x.id, false]));
export const same = (a, b) => FEATURES.every(x => isOn(a, x.id) === isOn(b, x.id));
