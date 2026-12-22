import { River, moonPhase, timeOfDay } from './river-scene.ts';
import { reduced, stage } from './stage.ts';

const root = document.querySelector<HTMLElement>('[data-river]');
const art = root?.querySelector<HTMLElement>('[data-river-art]');
const time = root?.querySelector('time');
const call = root?.querySelector<HTMLElement>('[data-call]');

if (art && time && call) {
  let river: River | null = null;
  let cols = 1;

  const { still, at } = stage(
    art,
    (grid, dt, dark) => {
      const now = new Date();
      const hour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
      cols = grid.cols;
      river ??= new River(cols, hour);
      river.draw(grid, { hour, moon: moonPhase(now.getTime()), dark }, dt);

      const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      if (time.dateTime === clock) return;
      time.dateTime = clock;
      time.textContent = `${clock} · ${timeOfDay(hour)}`;
    },
    { top: 4, bottom: 9 },
  );

  // Nothing moves under reduced motion, but the hour still does.
  setInterval(() => reduced.matches && still(), 60_000);

  const offer = () => (call.hidden = reduced.matches);
  offer();
  reduced.addEventListener('change', offer);
  art.addEventListener('click', (e) => {
    if (!reduced.matches) river?.call(at(e).x, cols);
  });
  call.querySelector('button')?.addEventListener('click', () => river?.call(cols * (0.25 + Math.random() * 0.5), cols));
}
