/** Turns the questions list into buttons. The page answers, and the cat chips in. */
export function startAsk(quip: (text: string) => void, surge: () => void) {
  const section = document.querySelector<HTMLElement>('.ask')!, list = section.querySelector('dl')!;
  const bar = Object.assign(document.createElement('div'), { className: 'questions' });
  const answer = Object.assign(document.createElement('p'), { className: 'answer' });
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Questions');
  answer.setAttribute('role', 'status');

  [...list.children].forEach((item, i) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'question', textContent: item.querySelector('dt')!.textContent });
    const show = () => {
      bar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      answer.textContent = item.querySelector('dd')!.textContent;
      answer.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    };
    button.addEventListener('click', () => { show(); const { quip: line, surge: go } = (item as HTMLElement).dataset; quip(line!);
      // Leave time to read the answer before the lights go down.
      if (go !== undefined) setTimeout(surge, 2600); });
    bar.append(button);
    if (!i) { show(); }
  });
  section.classList.add('live');
  list.before(bar, answer);
}
