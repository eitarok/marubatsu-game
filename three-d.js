import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const SIZE = 4;
const CELL_COUNT = SIZE ** 3;
const COLUMN_COUNT = SIZE ** 2;
const isEnglish = document.documentElement.lang === "en";

function indexOf(x, y, z) {
  return x + z * SIZE + y * SIZE * SIZE;
}

function coordinatesOf(index) {
  const y = Math.floor(index / (SIZE * SIZE));
  const rest = index % (SIZE * SIZE);
  return { x: rest % SIZE, y, z: Math.floor(rest / SIZE) };
}

function inside(value) {
  return value >= 0 && value < SIZE;
}

function createWinLines() {
  const directions = [];
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        if (dx === 0 && dy === 0 && dz === 0) continue;
        const first = dx !== 0 ? dx : dy !== 0 ? dy : dz;
        if (first > 0) directions.push({ dx, dy, dz });
      }
    }
  }

  const lines = [];
  for (const { dx, dy, dz } of directions) {
    for (let x = 0; x < SIZE; x += 1) {
      for (let y = 0; y < SIZE; y += 1) {
        for (let z = 0; z < SIZE; z += 1) {
          const before = { x: x - dx, y: y - dy, z: z - dz };
          if (inside(before.x) && inside(before.y) && inside(before.z)) continue;
          const line = [];
          for (let step = 0; step < SIZE; step += 1) {
            const nx = x + dx * step;
            const ny = y + dy * step;
            const nz = z + dz * step;
            if (!inside(nx) || !inside(ny) || !inside(nz)) break;
            line.push(indexOf(nx, ny, nz));
          }
          if (line.length === SIZE) lines.push(line);
        }
      }
    }
  }
  return lines;
}

const WIN_LINES = createWinLines();
const state = {
  board: Array(CELL_COUNT).fill(null),
  heights: Array(COLUMN_COUNT).fill(0),
  turn: "B",
  mode: "cpu",
  humanSide: "B",
  difficulty: "normal",
  winner: null,
  draw: false,
  busy: false,
  thinking: false,
  scores: { B: 0, W: 0 },
};

const viewport = document.querySelector("#three-viewport");
const gameRoot = document.querySelector("#gravity-game");
const canvas = document.querySelector("#three-canvas");
const statusEl = document.querySelector("#three-status");
const columnPad = document.querySelector("#column-pad");
const difficultySetting = document.querySelector("#three-difficulty-setting");
const sideSetting = document.querySelector("#three-side-setting");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x161b1a);
scene.fog = new THREE.Fog(0x161b1a, 16, 25);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50);
camera.position.set(9.4, 8.2, 10.6);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 2.15, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.enablePan = false;
controls.minDistance = 8;
controls.maxDistance = 18;
controls.minPolarAngle = 0.25;
controls.maxPolarAngle = Math.PI * 0.51;
controls.update();

scene.add(new THREE.HemisphereLight(0xfff7df, 0x26332f, 2.15));
const keyLight = new THREE.DirectionalLight(0xfff4d6, 4.4);
keyLight.position.set(7, 12, 9);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -7;
keyLight.shadow.camera.right = 7;
keyLight.shadow.camera.top = 8;
keyLight.shadow.camera.bottom = -5;
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x7fd8c2, 2.2);
rimLight.position.set(-8, 5, -7);
scene.add(rimLight);

const boardGroup = new THREE.Group();
scene.add(boardGroup);

const baseMaterial = new THREE.MeshStandardMaterial({ color: 0x3d4944, metalness: 0.28, roughness: 0.45 });
const base = new THREE.Mesh(new THREE.BoxGeometry(7.25, 0.5, 7.25), baseMaterial);
base.position.y = -0.35;
base.receiveShadow = true;
boardGroup.add(base);

const baseEdge = new THREE.LineSegments(
  new THREE.EdgesGeometry(base.geometry),
  new THREE.LineBasicMaterial({ color: 0xd6b76b, transparent: true, opacity: 0.8 }),
);
baseEdge.position.copy(base.position);
boardGroup.add(baseEdge);

const grid = new THREE.GridHelper(6.2, 4, 0x8f9a94, 0x59635e);
grid.position.y = -0.075;
grid.material.transparent = true;
grid.material.opacity = 0.48;
boardGroup.add(grid);

const spacing = 1.55;
const rodHeight = 5.9;
const rodMaterial = new THREE.MeshStandardMaterial({ color: 0xc8aa64, metalness: 0.72, roughness: 0.25 });
const pickerMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
const rodGeometry = new THREE.CylinderGeometry(0.065, 0.065, rodHeight, 14);
const pickerGeometry = new THREE.CylinderGeometry(0.52, 0.52, rodHeight + 0.6, 12);
const pickTargets = [];

function worldPositionForColumn(column) {
  const x = column % SIZE;
  const z = Math.floor(column / SIZE);
  return {
    x: (x - (SIZE - 1) / 2) * spacing,
    z: (z - (SIZE - 1) / 2) * spacing,
  };
}

for (let column = 0; column < COLUMN_COUNT; column += 1) {
  const position = worldPositionForColumn(column);
  const rod = new THREE.Mesh(rodGeometry, rodMaterial);
  rod.position.set(position.x, rodHeight / 2 - 0.08, position.z);
  rod.castShadow = true;
  boardGroup.add(rod);

  const picker = new THREE.Mesh(pickerGeometry, pickerMaterial);
  picker.position.copy(rod.position);
  picker.userData.column = column;
  boardGroup.add(picker);
  pickTargets.push(picker);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.035, 10, 28),
    new THREE.MeshStandardMaterial({ color: 0x7b8982, metalness: 0.45, roughness: 0.35 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(position.x, -0.045, position.z);
  boardGroup.add(ring);
}

const hoverRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.57, 0.055, 12, 36),
  new THREE.MeshBasicMaterial({ color: 0x72e0bd }),
);
hoverRing.rotation.x = Math.PI / 2;
hoverRing.position.y = 0.01;
hoverRing.visible = false;
boardGroup.add(hoverRing);

const sphereGeometry = new THREE.SphereGeometry(0.59, 32, 22);
const winMarkerGeometry = new THREE.SphereGeometry(0.67, 16, 12);
const winMarkerMaterial = new THREE.MeshBasicMaterial({ color: 0xf0c64e, transparent: true, opacity: 0.62, wireframe: true });
const ballMeshes = Array(CELL_COUNT).fill(null);
const winMarkers = [];
const animations = [];
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerStart = null;
let hoveredColumn = null;

function other(player) {
  return player === "B" ? "W" : "B";
}

function labelFor(player) {
  if (state.mode === "human") return player === "B" ? (isEnglish ? "Player 1" : "プレイヤー1") : (isEnglish ? "Player 2" : "プレイヤー2");
  return player === state.humanSide ? (isEnglish ? "You" : "あなた") : "CPU";
}

function colorName(player) {
  return player === "B" ? (isEnglish ? "Black" : "黒") : (isEnglish ? "White" : "白");
}

function legalColumns(heights = state.heights) {
  return heights.map((height, column) => height < SIZE ? column : null).filter(Number.isInteger);
}

function checkWinner(board) {
  for (const line of WIN_LINES) {
    const mark = board[line[0]];
    if (mark && line.every((index) => board[index] === mark)) return { player: mark, line };
  }
  return null;
}

function simulateDrop(board, heights, column, player) {
  if (heights[column] >= SIZE) return null;
  const nextBoard = [...board];
  const nextHeights = [...heights];
  const x = column % SIZE;
  const z = Math.floor(column / SIZE);
  const y = nextHeights[column];
  const index = indexOf(x, y, z);
  nextBoard[index] = player;
  nextHeights[column] += 1;
  return { board: nextBoard, heights: nextHeights, index, x, y, z };
}

function makeBall(player, index) {
  const isBlack = player === "B";
  const material = new THREE.MeshPhysicalMaterial({
    color: isBlack ? 0x121514 : 0xf9f6e9,
    metalness: isBlack ? 0.34 : 0.08,
    roughness: isBlack ? 0.2 : 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.13,
    emissive: 0x000000,
  });
  const mesh = new THREE.Mesh(sphereGeometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.boardIndex = index;
  scene.add(mesh);
  ballMeshes[index] = mesh;
  return mesh;
}

function targetY(level) {
  return 0.58 + level * 1.27;
}

function highlightWinner(line) {
  for (const index of line) {
    const mesh = ballMeshes[index];
    if (!mesh) continue;
    const marker = new THREE.Mesh(winMarkerGeometry, winMarkerMaterial);
    marker.position.copy(mesh.position);
    scene.add(marker);
    winMarkers.push(marker);
  }
}

function finishDrop() {
  const win = checkWinner(state.board);
  if (win) {
    state.winner = win;
    state.scores[win.player] += 1;
    highlightWinner(win.line);
  } else if (legalColumns().length === 0) {
    state.draw = true;
  } else {
    state.turn = other(state.turn);
  }
  state.busy = false;
  updateUI();
  maybeCpuTurn();
}

function dropColumn(column) {
  if (state.busy || state.thinking || state.winner || state.draw || state.heights[column] >= SIZE) return false;
  const result = simulateDrop(state.board, state.heights, column, state.turn);
  if (!result) return false;
  const player = state.turn;
  state.board = result.board;
  state.heights = result.heights;
  state.busy = true;
  const position = worldPositionForColumn(column);
  const mesh = makeBall(player, result.index);
  mesh.position.set(position.x, 6.55, position.z);
  animations.push({ mesh, from: 6.55, to: targetY(result.y), started: performance.now(), duration: 520 });
  updateUI();
  return true;
}

function immediateColumn(board, heights, player) {
  return legalColumns(heights).find((column) => {
    const next = simulateDrop(board, heights, column, player);
    return checkWinner(next.board)?.player === player;
  });
}

function evaluateBoard(board, player) {
  const weights = [0, 2, 14, 105, 10000];
  let score = 0;
  for (const line of WIN_LINES) {
    const own = line.filter((index) => board[index] === player).length;
    const rival = line.filter((index) => board[index] === other(player)).length;
    if (!rival) score += weights[own];
    if (!own) score -= weights[rival] * 1.12;
  }
  return score;
}

function minimax(board, heights, turn, cpu, depth, alpha, beta) {
  const winner = checkWinner(board);
  if (winner) return winner.player === cpu ? 100000 + depth : -100000 - depth;
  const columns = legalColumns(heights);
  if (depth === 0 || columns.length === 0) return evaluateBoard(board, cpu);
  const maximizing = turn === cpu;
  let best = maximizing ? -Infinity : Infinity;
  const ordered = columns
    .map((column) => ({ column, next: simulateDrop(board, heights, column, turn) }))
    .sort((a, b) => evaluateBoard(b.next.board, turn) - evaluateBoard(a.next.board, turn));

  for (const item of ordered) {
    const score = minimax(item.next.board, item.next.heights, other(turn), cpu, depth - 1, alpha, beta);
    best = maximizing ? Math.max(best, score) : Math.min(best, score);
    if (maximizing) alpha = Math.max(alpha, best);
    else beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

function chooseCpuColumn() {
  const cpu = other(state.humanSide);
  const columns = legalColumns();
  if (state.difficulty === "easy") return columns[Math.floor(Math.random() * columns.length)];

  const winning = immediateColumn(state.board, state.heights, cpu);
  if (winning !== undefined) return winning;
  const blocking = immediateColumn(state.board, state.heights, state.humanSide);
  if (blocking !== undefined && (state.difficulty === "hard" || Math.random() < 0.85)) return blocking;

  if (state.difficulty === "normal") {
    const ranked = columns
      .map((column) => ({ column, score: evaluateBoard(simulateDrop(state.board, state.heights, column, cpu).board, cpu) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
    return ranked[Math.floor(Math.random() * ranked.length)].column;
  }

  let bestScore = -Infinity;
  let bestColumns = [];
  for (const column of columns) {
    const next = simulateDrop(state.board, state.heights, column, cpu);
    const score = minimax(next.board, next.heights, state.humanSide, cpu, 3, -Infinity, Infinity);
    if (score > bestScore) {
      bestScore = score;
      bestColumns = [column];
    } else if (score === bestScore) bestColumns.push(column);
  }
  return bestColumns[Math.floor(Math.random() * bestColumns.length)];
}

function maybeCpuTurn() {
  if (state.mode !== "cpu" || state.winner || state.draw || state.busy || state.turn === state.humanSide) return;
  state.thinking = true;
  updateUI();
  window.setTimeout(() => {
    state.thinking = false;
    const column = chooseCpuColumn();
    if (column !== undefined) dropColumn(column);
  }, 420);
}

function canHumanPlay() {
  return !state.busy && !state.thinking && !state.winner && !state.draw && (state.mode === "human" || state.turn === state.humanSide);
}

function updateUI() {
  gameRoot.dataset.pieces = String(state.board.filter(Boolean).length);
  gameRoot.dataset.heights = state.heights.join(",");
  gameRoot.dataset.winLines = String(WIN_LINES.length);
  gameRoot.dataset.winner = state.winner?.player || "";
  document.querySelector("#black-label").textContent = labelFor("B");
  document.querySelector("#white-label").textContent = labelFor("W");
  document.querySelector("#black-score").textContent = state.scores.B;
  document.querySelector("#white-score").textContent = state.scores.W;

  if (state.winner) statusEl.textContent = isEnglish ? `${labelFor(state.winner.player)} (${colorName(state.winner.player)}) wins!` : `${labelFor(state.winner.player)}・${colorName(state.winner.player)}の勝ち！`;
  else if (state.draw) statusEl.textContent = isEnglish ? "It's a draw." : "引き分けです";
  else if (state.thinking) statusEl.textContent = isEnglish ? "CPU is thinking..." : "CPUが考えています…";
  else if (state.busy) statusEl.textContent = isEnglish ? `${colorName(state.turn)} ball is dropping...` : `${colorName(state.turn)}の玉が落ちています…`;
  else statusEl.textContent = isEnglish ? `${labelFor(state.turn)}'s turn (${colorName(state.turn)})` : `${labelFor(state.turn)}・${colorName(state.turn)}の番です`;

  [...columnPad.querySelectorAll("button")].forEach((button) => {
    const column = Number(button.dataset.column);
    button.disabled = state.heights[column] >= SIZE || !canHumanPlay();
    button.classList.toggle("hovered", column === hoveredColumn);
  });
}

function clearBalls() {
  animations.length = 0;
  while (winMarkers.length) scene.remove(winMarkers.pop());
  for (let index = 0; index < ballMeshes.length; index += 1) {
    const mesh = ballMeshes[index];
    if (!mesh) continue;
    scene.remove(mesh);
    mesh.material.dispose();
    ballMeshes[index] = null;
  }
}

function resetRound(resetScore = false) {
  clearBalls();
  state.board = Array(CELL_COUNT).fill(null);
  state.heights = Array(COLUMN_COUNT).fill(0);
  state.turn = "B";
  state.winner = null;
  state.draw = false;
  state.busy = false;
  state.thinking = false;
  if (resetScore) state.scores = { B: 0, W: 0 };
  updateUI();
  maybeCpuTurn();
}

for (let column = 0; column < COLUMN_COUNT; column += 1) {
  const x = column % SIZE;
  const z = Math.floor(column / SIZE);
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.column = String(column);
  button.textContent = `${String.fromCharCode(65 + z)}${x + 1}`;
  button.setAttribute("aria-label", isEnglish ? `Row ${z + 1}, column ${x + 1}` : `${z + 1}列目の奥行き、左から${x + 1}本目`);
  button.addEventListener("mouseenter", () => setHoveredColumn(column));
  button.addEventListener("mouseleave", () => setHoveredColumn(null));
  button.addEventListener("click", () => {
    if (canHumanPlay()) dropColumn(column);
  });
  columnPad.appendChild(button);
}

function setHoveredColumn(column) {
  hoveredColumn = column;
  hoverRing.visible = column !== null && state.heights[column] < SIZE;
  if (hoverRing.visible) {
    const position = worldPositionForColumn(column);
    hoverRing.position.x = position.x;
    hoverRing.position.z = position.z;
  }
  updateUI();
}

function raycastColumn(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(pickTargets, false)[0]?.object.userData.column ?? null;
}

canvas.addEventListener("pointerdown", (event) => {
  pointerStart = { x: event.clientX, y: event.clientY };
});

canvas.addEventListener("pointermove", (event) => {
  if (pointerStart) return;
  setHoveredColumn(raycastColumn(event));
});

canvas.addEventListener("pointerleave", () => {
  pointerStart = null;
  setHoveredColumn(null);
});

canvas.addEventListener("pointerup", (event) => {
  if (!pointerStart) return;
  const distance = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
  pointerStart = null;
  if (distance > 7 || !canHumanPlay()) return;
  const column = raycastColumn(event);
  if (column !== null) dropColumn(column);
});

document.querySelectorAll("[data-3d-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    state.mode = button.getAttribute("data-3d-mode");
    document.querySelectorAll("[data-3d-mode]").forEach((item) => item.classList.toggle("active", item === button));
    const isCpu = state.mode === "cpu";
    difficultySetting.classList.toggle("inactive", !isCpu);
    sideSetting.classList.toggle("inactive", !isCpu);
    difficultySetting.querySelectorAll("button").forEach((item) => { item.disabled = !isCpu; });
    sideSetting.querySelectorAll("button").forEach((item) => { item.disabled = !isCpu; });
    resetRound(true);
  });
});

document.querySelectorAll("[data-3d-side]").forEach((button) => {
  button.addEventListener("click", () => {
    state.humanSide = button.getAttribute("data-3d-side");
    document.querySelectorAll("[data-3d-side]").forEach((item) => item.classList.toggle("active", item === button));
    resetRound(true);
  });
});

document.querySelectorAll("[data-3d-difficulty]").forEach((button) => {
  button.addEventListener("click", () => {
    state.difficulty = button.getAttribute("data-3d-difficulty");
    document.querySelectorAll("[data-3d-difficulty]").forEach((item) => item.classList.toggle("active", item === button));
    resetRound(true);
  });
});

document.querySelector("#three-new-game").addEventListener("click", () => resetRound(false));
document.querySelector("#year").textContent = new Date().getFullYear();

const resizeObserver = new ResizeObserver(() => {
  const width = Math.max(1, viewport.clientWidth);
  const height = Math.max(1, viewport.clientHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
});
resizeObserver.observe(viewport);

function animate(time) {
  requestAnimationFrame(animate);
  if (animations.length) {
    const animation = animations[0];
    const progress = Math.min(1, (time - animation.started) / animation.duration);
    const eased = 1 - (1 - progress) ** 3;
    const bounce = Math.sin(progress * Math.PI) * (1 - progress) * 0.24;
    animation.mesh.position.y = THREE.MathUtils.lerp(animation.from, animation.to, eased) + bounce;
    if (progress >= 1) {
      animation.mesh.position.y = animation.to;
      animations.shift();
      finishDrop();
    }
  }
  controls.update();
  renderer.render(scene, camera);
}

window.gravityGame = {
  getState: () => ({
    board: [...state.board],
    heights: [...state.heights],
    turn: state.turn,
    winner: state.winner ? { ...state.winner, line: [...state.winner.line] } : null,
    winLineCount: WIN_LINES.length,
  }),
};

if (WIN_LINES.length !== 76) console.warn(`立体四目の勝ち筋が${WIN_LINES.length}本です。`);
updateUI();
requestAnimationFrame(animate);
