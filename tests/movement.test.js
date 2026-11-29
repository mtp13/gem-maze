const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { queueDirection, stepPlayer } = require("../game.js");

function makePlayer(overrides = {}) {
  return {
    x: 0,
    y: 0,
    from: null,
    t: 1,
    dir: null,
    nextDir: null,
    face: "right",
    ...overrides,
  };
}

function makeMaze(openMap) {
  return (x, y, dir) => (openMap[`${x},${y}`] ?? []).includes(dir);
}

describe("Pac-Man movement and turn buffering", () => {
  it("continues down a straight corridor and stops at a bend if no turn is queued", () => {
    const canMove = makeMaze({
      "0,0": ["right"],
      "1,0": ["left", "right"],
      "2,0": ["left", "down"],
    });
    const p = makePlayer();

    queueDirection(p, "right");
    assert.equal(stepPlayer(p, canMove), true);
    assert.deepEqual(
      { x: p.x, y: p.y, dir: p.dir, face: p.face },
      {
        x: 1,
        y: 0,
        dir: "right",
        face: "right",
      },
    );

    p.t = 1;
    assert.equal(stepPlayer(p, canMove), true);
    assert.equal(p.x, 2);
    assert.equal(p.dir, "right");

    p.t = 1;
    assert.equal(stepPlayer(p, canMove), false);
    assert.equal(p.x, 2);
    assert.equal(p.dir, null);
  });

  it("buffers a perpendicular turn and executes it at the first open cell", () => {
    const canMove = makeMaze({
      "0,0": ["right"],
      "1,0": ["left", "right"],
      "2,0": ["left", "right", "down"],
      "2,1": ["up", "down"],
    });
    const p = makePlayer();

    queueDirection(p, "right");
    stepPlayer(p, canMove);

    p.t = 0.5;
    queueDirection(p, "down");
    assert.equal(p.nextDir, "down");

    p.t = 1;
    assert.equal(stepPlayer(p, canMove), true);
    assert.equal(p.x, 2);
    assert.equal(p.dir, "right");
    assert.equal(p.nextDir, "down");

    p.t = 1;
    assert.equal(stepPlayer(p, canMove), true);
    assert.deepEqual(
      { x: p.x, y: p.y, dir: p.dir, face: p.face, nextDir: p.nextDir },
      { x: 2, y: 1, dir: "down", face: "down", nextDir: null },
    );
  });

  it("reverses immediately mid-cell while preserving interpolated position", () => {
    const canMove = makeMaze({
      "0,0": ["right"],
      "1,0": ["left", "right"],
    });
    const p = makePlayer();

    queueDirection(p, "right");
    stepPlayer(p, canMove);
    p.t = 0.3;
    const beforeX = p.from.x + (p.x - p.from.x) * p.t;

    queueDirection(p, "left");
    const afterX = p.from.x + (p.x - p.from.x) * p.t;

    assert.equal(p.dir, "left");
    assert.equal(p.face, "left");
    assert.equal(p.x, 0);
    assert.equal(p.nextDir, null);
    assert.ok(Math.abs(beforeX - afterX) < 1e-9);
  });

  it("cancels a queued turn when queuing the current direction mid-cell", () => {
    const canMove = makeMaze({
      "0,0": ["right"],
      "1,0": ["left", "right", "up"],
    });
    const p = makePlayer();

    queueDirection(p, "right");
    stepPlayer(p, canMove);
    p.t = 0.4;
    queueDirection(p, "up");
    assert.equal(p.nextDir, "up");

    queueDirection(p, "right");
    assert.equal(p.nextDir, null);

    p.t = 1;
    assert.equal(stepPlayer(p, canMove), true);
    assert.equal(p.dir, "right");
  });

  it("clears a blocked queued turn when stopping at a dead end", () => {
    const canMove = makeMaze({
      "0,0": ["right"],
      "1,0": ["left"],
    });
    const p = makePlayer();

    queueDirection(p, "right");
    stepPlayer(p, canMove);
    p.t = 0.5;
    queueDirection(p, "up");

    p.t = 1;
    assert.equal(stepPlayer(p, canMove), false);
    assert.equal(p.dir, null);
    assert.equal(p.nextDir, null);
    assert.equal(p.face, "up");
  });
});
