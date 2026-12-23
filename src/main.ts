import { day, paintPage } from './scene/sky';

paintPage(day);

const canvas = document.querySelector<HTMLCanvasElement>('#sky')!;

// The word and its gradient are already on screen. The theatre is an extra: if it can't start, nothing is missing.
import('./scene/theatre')
  .then(({ openTheatre }) => openTheatre(canvas, day))
  .then(() => canvas.classList.add('ready'))
  .catch(() => canvas.remove());
