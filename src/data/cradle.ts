export const STAGES = ['spec', 'plan', 'code', 'review', 'ship'] as const;
export const BEAM_Y = 18;
export const CRADLE_L = 116;
// The pendulum's scale, 120px to the metre. Repeated rather than imported: a
// module shared with the pendulum becomes a second file the first visit has to
// wait for before the pendulum can run.
export const CRADLE_L_M = CRADLE_L / 120;
export const CENTER_X = 120;
export const BALL_R = 11;
// A hair of space, so balls at rest are not forever in contact.
export const CRADLE_GAP = 0.5;
// Past this an outer ball's edge leaves the drawing.
export const MAX_ANGLE = (32 * Math.PI) / 180;

export const restX = (i: number) => CENTER_X + (i - (STAGES.length - 1) / 2) * (2 * BALL_R + CRADLE_GAP);
