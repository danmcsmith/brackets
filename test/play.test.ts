import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Dents } from '../src/craft/dents';
import { Bob } from '../src/play/bob';

const run = (thing: { update(dt: number): void }, seconds: number, each?: () => void) => {
  for (let t = 0; t < seconds; t += 1 / 60) { thing.update(1 / 60); each?.(); }
};

describe('a tugged puppet', () => {
  it.each([0.45, 1, 2.4])('stays within reach however hard it is pulled, and comes to rest where it hung (heft %d)', (heft) => {
    const bob = new Bob(heft, 1);
    bob.hold(50, -50, 1);
    run(bob, 2);
    expect(bob.x).toBeCloseTo(1.1, 1);
    expect(bob.y).toBeCloseTo(-1.4, 1);
    bob.release();
    let highest = 0;
    run(bob, 2, () => (highest = Math.max(highest, bob.y)));
    expect(highest).toBeGreaterThan(0.3); // it bounces
    expect(highest).toBeLessThan(1.4);
    run(bob, 40);
    for (const v of [bob.x, bob.y, bob.roll]) expect(Math.abs(v)).toBeLessThan(0.01);
    expect(Math.abs(Math.sin(bob.turn / 2))).toBeLessThan(0.01); // facing the front again
  });

  it('survives a slow or stuttering screen', () => {
    const bob = new Bob(0.45, 3);
    bob.hold(3, -3, -1);
    for (const dt of [0.25, 0.01, 0.25, 5, 0.2]) bob.update(dt);
    bob.release();
    for (let i = 0; i < 200; i++) bob.update(0.25);
    expect(Math.abs(bob.y)).toBeLessThan(0.01);
  });
});

describe('pressed felt', () => {
  it('sinks under a thumb and puffs back out slowly', () => {
    const felt = new Dents(0.3, 0.2), lift = felt.press(new Vector3(1, 2, 3)), deepest = () => Math.max(...felt.at.map((a) => a.w));
    run(felt, 0.5);
    expect(deepest()).toBeCloseTo(0.2, 2);
    lift();
    run(felt, 0.3);
    expect(deepest()).toBeGreaterThan(0.08);
    run(felt, 6);
    expect(felt.touched.value).toBe(0);
  });

  it('keeps the dent that is being held, however many strokes are laid', () => {
    const felt = new Dents(0.3, 0.2);
    felt.press(new Vector3(9, 9, 9));
    run(felt, 0.3);
    for (let i = 0; i < 30; i++) { felt.stroke(new Vector3(i, 0, 0), new Vector3(1, 0, 0), 0.4); felt.update(0.03); }
    expect(felt.at.some((a) => a.x === 9 && a.w > 0.15)).toBe(true);
    run(felt, 8);
    felt.at.filter((a) => a.x !== 9).forEach((a) => expect(a.w).toBe(0));
  });
});
