import { cases } from './cases';
import { startContact } from './contact';
import { startMotion } from './motion';

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const can3d = !calm && !!document.createElement('canvas').getContext('webgl2');

// The page is complete without 3D: .flight only upgrades the project list.
root.classList.add(can3d ? 'flight' : 'no3d');
const motion = startMotion(calm);

const flatten = () => {
  root.classList.replace('flight', 'no3d');
  document.querySelectorAll<HTMLElement>('.work article').forEach((a) => a.removeAttribute('style'));
  motion.refresh();
};
if (can3d) {
  addEventListener('stage-lost', flatten);
  import('./stage').then(({ createStage }) => createStage(document.querySelector('#stage')!)).catch((error) => {
    console.warn('3D stage unavailable, showing the plain list instead.', error);
    flatten();
  });
}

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
