/* Mega Sale Madness — the conveyor's shape and the floor plan. Pure geometry, no DOM.
   The belt enters at the top left, runs right, loops down around a curve, runs back left and
   drops into the backlog cage. The four drop zones sit along the bottom. */
(function (root) {
  'use strict';

  const W = 400, H = 600;
  const A_Y = 178, B_Y = 338, TURN_X = 302, R = (B_Y - A_Y) / 2;
  const START_X = -34, END_X = 46;
  const LEN_A = TURN_X - START_X;          // top belt, left → right
  const LEN_T = Math.PI * R;               // the curve
  const LEN_B = TURN_X - END_X;            // bottom belt, right → left
  const LENGTH = LEN_A + LEN_T + LEN_B;
  const BELT_W = 62;

  // Position on the belt for a distance s from the entry
  function point(s) {
    if (s <= LEN_A) return { x: START_X + s, y: A_Y };
    if (s <= LEN_A + LEN_T) {
      const a = -Math.PI / 2 + (s - LEN_A) / R;
      return { x: TURN_X + Math.cos(a) * R, y: A_Y + R + Math.sin(a) * R };
    }
    return { x: TURN_X - (s - LEN_A - LEN_T), y: B_Y };
  }

  // Drop zones (lanes) along the bottom: a forgiving band that starts just under the lower belt
  const LANE_TOP = 438, LANE_ZONE_TOP = 384;
  const lanes = [0, 1, 2, 3].map(i => ({ i, x0: i * 100, x1: (i + 1) * 100, cx: i * 100 + 50 }));
  function laneAt(x, y) {
    if (y < LANE_ZONE_TOP) return -1;
    return Math.max(0, Math.min(3, Math.floor(x / 100)));
  }

  // Where the backlog pile sits, and where the breakdown wrench appears
  const cage = { x: 0, y: 374, w: 58, h: 56 };
  const motor = { x: TURN_X + 38, y: A_Y + R };

  const api = { W, H, A_Y, B_Y, TURN_X, R, START_X, END_X, LEN_A, LEN_T, LEN_B, LENGTH, BELT_W,
    LANE_TOP, LANE_ZONE_TOP, lanes, point, laneAt, cage, motor };
  root.MegaSaleTrack = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
