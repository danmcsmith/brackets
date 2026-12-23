import { createClock } from './time/clock';
import { lookFor, paintPage } from './scene/sky';

const clock = createClock(location.search);
const paint = () => paintPage(lookFor(clock.sun()));
paint();
setInterval(paint, clock.speed > 20 ? 100 : 1000);

// The word and its gradient are already on screen. The theatre is an extra: if it can't start, nothing is missing.
const open = async () => {
  const canvas = document.querySelector<HTMLCanvasElement>('#sky')!;
  try {
    const { openTheatre } = await import('./scene/theatre');
    await openTheatre(canvas, clock);
    canvas.classList.add('ready');
  } catch {
    canvas.remove();
  }
};
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', open);
else void open();
