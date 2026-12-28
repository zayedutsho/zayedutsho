import { cases } from './cases';
import { startContact } from './contact';
import { startMotion } from './motion';

const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const motion = startMotion(calm);

// Three.js is the heaviest file, so the words are on screen before it arrives.
(async () => {
  try {
    const photo = new Image();
    photo.src = '/portrait.webp';
    const [{ createStage }] = await Promise.all([import('./stage'), photo.decode()]);
    createStage(document.querySelector('#stage')!, photo, calm);
  } catch (error) {
    console.warn('3D stage unavailable, showing the photo instead.', error);
    root.classList.add('no3d');
    motion.refresh();
  }
})();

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
