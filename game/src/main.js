// Boot and the one loop: input is read every frame, the race advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. Screens: title, countdown on the grid, racing, paused,
// and the finish board. ?seed=N fixes the item draws and rival moods;
// ?shot=cover|grid|items|finish stages that scene for a screenshot instead.
import { FIELD, ITEMS, MAX_SPEED, STEP } from './config.js';
import { createAudio } from './audio.js';
import {
  ACTION_CONFIRM, ACTION_ITEM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import { createRace, stepRace } from './race.js';
import { createRandom } from './random.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { buildTrack } from './track.js';

const MAX_FRAME = 0.25; // a longer stall (hidden tab) is dropped, not replayed
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const track = buildTrack();
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - FIELD.width * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - FIELD.height * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const shot = params.get('shot');
if (shot) {
  const { race, opts } = stageShot(shot, track, createRandom(seed));
  render(ctx, race, opts);
  render(ctx, race, opts); // paint twice so fonts and gradients are settled
  window.__shotReady = true;
} else {
  const input = createInput(canvas);
  const audio = createAudio();
  let race = createRace(track, createRandom(seed));
  let screen = 'title';
  let countdown = 3.999;
  let banner = '';
  let bannerT = 0;
  let lastCount = 4;

  function say(message) { status.textContent = message; }
  function showBanner(text, seconds = 2.2) { banner = text; bannerT = seconds; }

  function startRace() {
    race = createRace(track, createRandom(seed + Math.floor(performance.now() / 1000)));
    screen = 'countdown';
    countdown = 3.999;
    lastCount = 4;
    banner = '';
    say('On the grid, eighth of eight. Three laps. Lights out soon.');
  }

  function handleEvents(events) {
    for (const event of events) {
      audio.play(event);
      if (event.startsWith('pickup:')) showBanner(`${ITEMS[event.slice(7)].label}!`, 1.6);
      else if (event === 'final-lap') showBanner('FINAL LAP!', 2.4);
      else if (event.startsWith('lap:')) showBanner(`LAP ${event.slice(4)}`, 1.8);
      else if (event === 'hit-rival') showBanner('ROCKET HIT — THEY SPIN!', 1.8);
      else if (event === 'player-spin') showBanner('YOU SPIN! STEADY…', 1.8);
      else if (event === 'shield-block') showBanner('SHIELD BLOCKED IT!', 1.8);
      else if (event === 'rival-rocket') showBanner('ROCKET INCOMING — DODGE!', 1.6);
      else if (event === 'shortcut') showBanner('PETAL CUT — SHORTCUT!', 2);
      else if (event === 'drift-boost-orange') showBanner('ORANGE BOOST!', 1.2);
      else if (event === 'finish') {
        screen = 'finish';
        say(race.player.place === 1 ? 'You win the Sunpetal Grand Prix!' : `Finished ${race.player.place} of 8.`);
      }
    }
  }

  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const actions = input.takeActions();
    if (actions) audio.unlock();
    if (actions & ACTION_MUTE) say(audio.toggleMute() ? 'Sound off.' : 'Sound on.');

    if (screen === 'title' || screen === 'finish') {
      if (actions & ACTION_CONFIRM) startRace();
    } else if (screen === 'countdown') {
      countdown -= dt;
      const count = Math.max(0, Math.ceil(countdown - 0.999));
      if (count !== lastCount) {
        lastCount = count;
        audio.play(count === 0 ? 'go' : 'count');
        if (count === 0) { screen = 'race'; showBanner('GO!', 1); }
      }
      render(ctx, race, { screen: 'countdown', count, steer: input.steer() });
      return;
    } else if (screen === 'paused') {
      if (actions & ACTION_PAUSE) screen = 'race';
      if (actions & ACTION_RESTART) startRace();
    } else if (screen === 'race') {
      if (actions & ACTION_PAUSE) screen = 'paused';
      if (actions & ACTION_RESTART) startRace();
    }

    if (screen === 'race') {
      accumulator += dt;
      let first = true;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const useItem = first && (actions & ACTION_ITEM) !== 0;
        first = false;
        handleEvents(stepRace(race, input.frame(useItem), STEP));
        if (screen !== 'race') { accumulator = 0; break; }
      }
    }
    bannerT = Math.max(0, bannerT - dt);
    audio.engine(race.player.speed / MAX_SPEED, screen === 'race');
    render(ctx, race, {
      screen,
      steer: input.steer(),
      brake: input.held.down,
      banner: bannerT > 0 ? banner : '',
    });
  }
  requestAnimationFrame(frame);
  say('Sunpetal Grand Prix. Press Enter to race.');
}
