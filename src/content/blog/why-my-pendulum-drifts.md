---
# A placeholder draft, written from the code in src/scripts/pendulum.ts, which left the site after commit b212e2f. Rewrite it in your own words before publishing.
title: Why my pendulum drifts
description: A frictionless pendulum keeps its energy. A simulated one gains it when both updates read the old state, and damping hides the bug.
date: 2026-12-19
draft: true
---

My home page used to have a pendulum you could throw. It slowed down and stopped after a few seconds. That part was on purpose. What would not have been on purpose is the opposite: a pendulum that swings a little higher every second until it whips over the top. The difference between the two is whether one update sees the other's result.

## The energy that should stay put

A frictionless pendulum of mass $m$ on a string of length $\ell$ keeps its total energy forever:

$$
E = \tfrac{1}{2} m \ell^2 \dot\theta^2 - m g \ell \cos\theta
$$

The kinetic and potential parts trade places twice per swing, but the sum never moves. So energy is the number to watch. If a simulation lets it creep up or down with no reason in the physics, the simulation is wrong, however smooth it looks.

## One update has to see the other

Each frame, the page stepped the angle $\theta$ and the angular speed $\omega$ forward in four small substeps:

```ts
const h = dt / 4;
for (let i = 0; i < 4; i++) {
  s.omega += (-(G / L) * Math.sin(s.theta) - s.damping * s.omega) * h;
  s.theta += s.omega * h;
}
```

The speed updated first, and the angle then moved with the new speed. The textbook explicit Euler method computes both changes from the old state instead: the angle moves with the old speed, and the speed changes with the old angle. For small swings that multiplies the energy by $1 + h^2 g/\ell$ on every step.

That factor looks harmless. At 60 frames a second, $h$ is $1/240$ of a second, and with a one-metre string the energy grows by about 4% every second. After a minute it is more than ten times what it started with.

Letting the second update use the first one's result is called semi-implicit Euler. For small swings its step has a determinant of exactly 1, so it cannot pump energy in or drain it out. The energy wobbles a little within each swing but never drifts. The order doesn't matter: moving the angle first and then updating the speed from the new angle is just as stable. What breaks it is letting both updates read the old state.

## Friction I added on purpose

The pendulum still stopped, because the speed update carried a damping term, `s.damping * s.omega`. It had two settings:

- `IDLE_DAMPING = 2` for the opening swing, so it came to rest in about five seconds.
- `THROWN_DAMPING = 0.25` after a throw or a key press, so a push kept swinging for a while.

The frame step was also capped at 1/30 of a second, so a slow frame never took one giant step.

Damping removes energy much faster than explicit Euler would add it, which is exactly why the bug would hide. It would only show once the damping went to zero.

## Where it stopped

A damped swing only reaches zero after infinite time. Below a tenth of a degree the bob moved a fifth of a pixel and the readout already said 0.0°, so the loop snapped it to rest there and stopped asking the browser for frames.
