// What people inside the buildings say when they are asked (E), through the card of src/happenings/. By what they are; the names
// are invented. A new one: short, dry, kind, and nothing real. No DOM and no three.js.

import { hash } from './inside-places.js';

const NAMES = ['Odalys', 'Bertrand', 'Imke', 'Tobias', 'Farrah', 'Linus', 'Marisol', 'Anselm', 'Yuki', 'Percival', 'Noor', 'Agnes', 'Dmitri', 'Wren', 'Ottoline', 'Hamish'];
export const TALK = {
  barista: { hint: 'order something', who: 'behind the counter', lines: [
    'One black coffee. The machine says it is ready. The machine is an optimist.', 'You want it to go? Everybody wants it to go. The chairs are lovely.', 'We have oat, soy and almond. We also have milk, but nobody dares to ask.',
    'I drew a leaf on it. If it looks like a goose, it is a goose.', 'That one is on the house. The house is very tall, it can afford it.', 'Your name for the cup? I will misspell it with care.'] },
  cafe: { hint: 'ask what is good', who: 'behind the counter', lines: [
    'Everything is good. The thing at the back is brave.', 'Today\'s special is yesterday\'s special with more confidence.', 'Take a seat. The one by the window complains the least.', 'We close when the last person has finished their story.'] },
  shop: { hint: 'ask for help', who: 'at the till', lines: [
    'Just looking? Good. Looking is free, and it is quiet work.', 'It comes in two sizes: yours and the other one.', 'If you cannot find it, we probably moved it so that you would talk to me.', 'No rush. The till needs a minute to wake up anyway.'] },
  desk: { hint: 'ask the way', who: 'at the desk', lines: [
    'Second door, then ask somebody who looks as if they know. That is how I learned it.', 'The lift is slow, the stairs are long. Choose your teacher.', 'You are exactly where the map says you are. Not everybody can say that.', 'Lost and found has eleven single gloves. Bring one, make a friend.'] },
  project: { hint: 'ask what it does', who: 'on the project floor', lines: [
    'It counts empty chairs. Today it counts very little. A success, I think.', 'The rover drives in circles. We call that a loop and are quite proud.', 'It worked at three in the morning. There are no witnesses.', 'We have a prototype, a deadline and one good chair. We take turns.', 'The error message says "should not happen". I find that comforting.'] },
  workshop: { hint: 'ask what this will be', who: 'at the bench', lines: [
    'A table. Then, after an accident, a stool. Now perhaps a spoon.', 'Measure twice, cut once, buy more wood.', 'It is not crooked. The room is.', 'Hold this. Thank you. That was the whole job.'] },
  library: { hint: 'whisper something', who: 'reading', lines: [
    'Shh. The book is getting to the good part. I have been told so for two hundred pages.', 'I came in for one footnote. That was on Tuesday.', 'If you need a pencil, there is one in my hair. There usually is.'] },
  commons: { hint: 'say hello', who: 'on a break', lines: [
    'I am studying. With my eyes closed. It goes deeper that way.', 'We are a study group. So far we have studied the menu.', 'Is this seat taken? No, it has been here all along.', 'Sit down. Nobody has ever regretted ten minutes.'] },
  view: { hint: 'look where they look', who: 'at the glass', lines: [
    'That is the river. That is the avenue. And that small thing there is your whole week.', 'From up here nobody is late.', 'I came up to look for my bicycle. I can see it. I cannot see who is on it.', 'On a clear day you can see Monday.'] },
  teacher: { hint: 'ask a question', who: 'before the class', lines: [
    'There are no silly questions. That one comes close, and I like it.', 'You are late, but so is my third slide. Sit anywhere.', 'It will be in the exam. Everything is in the exam. Life is in the exam.'] },
};
/** { hint, who, lines } for a place with `talk`. */
export function talkOf(p) {
  const t = TALK[p.talk]; if (!t) return null;
  return p.says ??= { hint: `E · ${t.hint}`, who: `${NAMES[Math.floor(hash(p.of.seed, p.key, 41) * NAMES.length)]}, ${t.who}`, lines: t.lines, at: Math.floor(hash(p.of.seed, p.key, 42) * t.lines.length) };
}
