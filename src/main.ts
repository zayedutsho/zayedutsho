import { cases } from './cases';
import { startContact } from './contact';
import { startMotion } from './motion';

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const can3d = !calm && !!document.createElement('canvas').getContext('webgl2');

// The page is complete without the cat: .walk only turns the list sideways.
if (can3d) root.classList.add('walk');
const motion = startMotion(calm);

const settle = () => { root.classList.remove('walk'); motion.refresh(); };
if (can3d) {
  addEventListener('stage-lost', settle);
  Promise.all([import('./stage'), import('./toys')])
    .then(([{ createStage }, { startToys }]) => startToys(createStage(document.querySelector('#stage')!, motion.walk)))
    .catch((error) => { console.warn('The cat could not load, showing a plain list instead.', error); settle(); });
}

const clock = document.querySelector('#clock')!;
const tell = () => (clock.textContent = `${new Intl.DateTimeFormat('en', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit' }).format(new Date())} in Bangladesh`);
tell();
setInterval(tell, 15000);

const dialog = document.querySelector<HTMLDialogElement>('#case')!;
const text = (tag: string, value: string) => Object.assign(document.createElement(tag), { textContent: value });
document.querySelectorAll<HTMLButtonElement>('[data-case]').forEach((button) =>
  button.addEventListener('click', () => {
    const item = cases[button.dataset.case!];
    dialog.querySelector('#case-title')!.textContent = item.title;
    dialog.querySelector('#case-intro')!.textContent = item.intro;
    dialog.querySelector('#case-body')!.replaceChildren(
      ...item.notes.map((note) => {
        const article = document.createElement('article');
        article.append(text('h3', note.title), text('p', note.problem), text('p', note.solution));
        return article;
      }),
    );
    dialog.showModal();
    dialog.scrollTop = 0;
    motion.pause();
  }),
);
dialog.querySelector('#case-close')!.addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (e) => { if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left) dialog.close(); });
dialog.addEventListener('close', () => motion.resume());

startContact();
