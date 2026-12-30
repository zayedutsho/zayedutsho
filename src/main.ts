import { cases } from './cases';
import { startContact } from './contact';
import { startHero } from './hero';
import { startLoader } from './loader';
import { startMotion } from './motion';

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const can3d = !calm && !!document.createElement('canvas').getContext('webgl2');

// The page is complete without the cat: .walk only turns the list sideways.
if (can3d) root.classList.add('walk');
startHero(calm);
const motion = startMotion(calm);
document.querySelector('.tour')!.addEventListener('click', () => motion.tour());

const settle = () => { root.classList.remove('walk'); motion.refresh(); };
const tasks: Promise<unknown>[] = [document.fonts.ready,
  // Decoded up front, so a poster never holds up the walk when it first appears.
  ...(can3d ? [Promise.all([...document.querySelectorAll<HTMLImageElement>('.panel img')].map((img) => img.decode().catch(() => {})))] : []),
  new Promise((done) => (document.readyState === 'complete' ? done(0) : addEventListener('load', done, { once: true })))];
let sculpted = can3d ? 0 : 1;
if (can3d) {
  addEventListener('stage-lost', settle);
  const track = <T,>(part: Promise<T>) => { tasks.push(part); return part; };
  tasks.push(Promise.all([track(import('./stage')), track(import('./toys')), track(import('./skills')), track(import('./ask'))])
    .then(async ([{ createStage }, { startToys }, { startSkills }, { startAsk }]) => {
      const stage = await createStage(document.querySelector('#stage')!, motion.walk, (share) => (sculpted = share));
      startToys(stage);
      startAsk(stage.quip, stage.surge);
      startSkills();
      motion.refresh();
      return stage.drawn;
    })
    .catch((error) => { console.warn('The cat could not load, showing a plain list instead.', error); sculpted = 1; settle(); }));
}
(window as unknown as { booted: boolean }).booted = true;
motion.pause();
startLoader(calm, tasks, () => sculpted).then(() => { motion.resume(); motion.enter(); });

document.querySelectorAll('.jobs details').forEach((d) => d.addEventListener('toggle', () => motion.refresh()));

const clock = document.querySelector('#clock')!;
const tell = () => (clock.textContent = `${new Intl.DateTimeFormat('en', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit' }).format(new Date())} in Bangladesh`);
tell();
setInterval(tell, 15000);

const dialog = document.querySelector<HTMLDialogElement>('#case')!;
const text = (tag: string, value: string) => Object.assign(document.createElement(tag), { textContent: value });
const keys = Object.keys(cases), next = dialog.querySelector<HTMLButtonElement>('#case-next')!;
const show = (key: string) => {
  const item = cases[key];
  dialog.querySelector('#case-title')!.textContent = item.title;
  dialog.querySelector('#case-intro')!.textContent = item.intro;
  dialog.querySelector('#case-body')!.replaceChildren(
    ...item.notes.map((note) => {
      const article = document.createElement('article');
      article.append(text('h3', note.title), text('p', note.problem), text('p', note.solution));
      return article;
    }),
  );
  const after = keys[(keys.indexOf(key) + 1) % keys.length];
  next.dataset.key = after;
  next.textContent = `Next: ${cases[after].title}`;
  dialog.scrollTop = 0;
};
document.querySelectorAll<HTMLButtonElement>('[data-case]').forEach((button) =>
  button.addEventListener('click', () => { show(button.dataset.case!); dialog.showModal(); dialog.scrollTop = 0; motion.pause(); }),
);
next.addEventListener('click', () => { show(next.dataset.key!); dialog.querySelector<HTMLElement>('#case-close')!.focus(); });
dialog.querySelector('#case-close')!.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => { if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left) dialog.close(); });
dialog.addEventListener('close', () => motion.resume());

const copy = document.querySelector<HTMLButtonElement>('#copy')!;
copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText('zayedutsho@gmail.com'); copy.textContent = 'Copied'; } catch { copy.textContent = 'Press and hold to copy'; }
  setTimeout(() => (copy.textContent = 'Copy'), 2000);
});

startContact();
