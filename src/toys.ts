import type { createStage, Toy } from './stage';

/** Toys can be dragged onto the page, or clicked to drop one beside the cat. */
export function startToys(stage: Awaited<ReturnType<typeof createStage>>) {
  document.querySelectorAll<HTMLButtonElement>('[data-toy]').forEach((button) => {
    const kind = button.dataset.toy as Toy;
    const copy = () => {
      const el = Object.assign(document.createElement('div'), { className: 'loose' });
      el.append(button.querySelector('svg')!.cloneNode(true));
      document.body.append(el);
      return el;
    };
    let held: HTMLElement | null = null, dragged = false;
    button.addEventListener('pointerdown', (down) => {
      dragged = false;
      button.setPointerCapture(down.pointerId);
      const move = (e: PointerEvent) => {
        if (!held && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 6) return;
        held ??= copy();
        dragged = true;
        held.style.transform = `translate(${e.clientX}px, ${e.clientY}px) scale(1.25)`;
      };
      const end = (e: PointerEvent) => {
        button.removeEventListener('pointermove', move);
        button.removeEventListener('pointerup', end);
        button.removeEventListener('pointercancel', end);
        if (held) stage.drop(kind, held, e.clientX, e.clientY);
        held = null;
      };
      button.addEventListener('pointermove', move);
      button.addEventListener('pointerup', end);
      button.addEventListener('pointercancel', end);
    });
    button.addEventListener('click', () => {
      if (dragged) return void (dragged = false);
      const at = stage.nearCat();
      stage.drop(kind, copy(), at.x, at.y);
    });
  });
}
