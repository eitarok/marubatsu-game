const SIZE = 6;
const WIN_LENGTH = 5;

function createWinLines() {
  const lines = [];
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col <= SIZE - WIN_LENGTH; col += 1) {
      lines.push(Array.from({ length: WIN_LENGTH }, (_, step) => row * SIZE + col + step));
    }
  }
  for (let col = 0; col < SIZE; col += 1) {
    for (let row = 0; row <= SIZE - WIN_LENGTH; row += 1) {
      lines.push(Array.from({ length: WIN_LENGTH }, (_, step) => (row + step) * SIZE + col));
    }
  }
  for (let row = 0; row <= SIZE - WIN_LENGTH; row += 1) {
    for (let col = 0; col <= SIZE - WIN_LENGTH; col += 1) {
      lines.push(Array.from({ length: WIN_LENGTH }, (_, step) => (row + step) * SIZE + col + step));
    }
    for (let col = WIN_LENGTH - 1; col < SIZE; col += 1) {
      lines.push(Array.from({ length: WIN_LENGTH }, (_, step) => (row + step) * SIZE + col - step));
    }
  }
  return lines;
}

const WIN_LINES = createWinLines();
const boardEl = document.querySelector("#board");
const isEnglish = document.documentElement.lang === "en";

for (let index = 0; index < SIZE * SIZE; index += 1) {
  const row = Math.floor(index / SIZE) + 1;
  const col = (index % SIZE) + 1;
  const cell = document.createElement("button");
  cell.type = "button";
  cell.className = "cell";
  cell.dataset.cell = String(index);
  cell.setAttribute("role", "gridcell");
  cell.dataset.label = isEnglish ? `Row ${row}, column ${col}` : `${row}行${col}列`;
  cell.setAttribute("aria-label", `${cell.dataset.label}${isEnglish ? ", empty" : "、空き"}`);
  boardEl.appendChild(cell);
}

const state = {
  board: Array(SIZE * SIZE).fill(null),
  order: { X: [], O: [] },
  turn: "X",
  mode: "cpu",
  humanSide: "X",
  difficulty: "normal",
  vanish: true,
  winner: null,
  draw: false,
  thinking: false,
  scores: { X: 0, O: 0 },
};

const cells = [...document.querySelectorAll(".cell")];
const statusEl = document.querySelector("#status");
const difficultySetting = document.querySelector("#difficulty-setting");
const sideSetting = document.querySelector("#side-setting");

function other(player) {
  return player === "X" ? "O" : "X";
}

function availableMoves(board) {
  return board.map((value, index) => value ? null : index).filter(Number.isInteger);
}

function checkWinner(board) {
  for (const line of WIN_LINES) {
    const mark = board[line[0]];
    if (mark && line.every((index) => board[index] === mark)) return { player: mark, line };
  }
  return null;
}

function simulateMove(board, order, player, index, vanish = state.vanish) {
  const nextBoard = [...board];
  const nextOrder = { X: [...order.X], O: [...order.O] };
  if (vanish && nextOrder[player].length >= 5) {
    const oldest = nextOrder[player].shift();
    nextBoard[oldest] = null;
  }
  nextBoard[index] = player;
  nextOrder[player].push(index);
  return { board: nextBoard, order: nextOrder };
}

function labelFor(player) {
  if (state.mode === "human") return player === "X" ? (isEnglish ? "Player 1" : "プレイヤー1") : (isEnglish ? "Player 2" : "プレイヤー2");
  return player === state.humanSide ? (isEnglish ? "You" : "あなた") : "CPU";
}

function playMove(index, player) {
  if (state.board[index] || state.winner || state.draw || state.thinking || player !== state.turn) return false;
  const next = simulateMove(state.board, state.order, player, index);
  state.board = next.board;
  state.order = next.order;
  const win = checkWinner(state.board);
  if (win) {
    state.winner = win;
    state.scores[win.player] += 1;
  } else if (!state.vanish && availableMoves(state.board).length === 0) {
    state.draw = true;
  } else {
    state.turn = other(state.turn);
  }
  render();
  return true;
}

function render() {
  cells.forEach((cell, index) => {
    const value = state.board[index];
    cell.textContent = value === "X" ? "×" : value === "O" ? "○" : "";
    cell.className = "cell";
    if (value) cell.classList.add(value.toLowerCase());
    const isNextToVanish = (state.order.X.length >= 5 && state.order.X[0] === index)
      || (state.order.O.length >= 5 && state.order.O[0] === index);
    if (state.vanish && isNextToVanish) cell.classList.add("oldest");
    if (state.winner?.line.includes(index)) cell.classList.add("win");
    cell.disabled = Boolean(value || state.winner || state.draw || state.thinking || (state.mode === "cpu" && state.turn !== state.humanSide));
    const markName = value ? (value === "X" ? (isEnglish ? "cross" : "バツ") : (isEnglish ? "circle" : "マル")) : (isEnglish ? "empty" : "空き");
    cell.setAttribute("aria-label", `${cell.dataset.label}${isEnglish ? ", " : "、"}${markName}`);
  });

  document.querySelector("#x-label").textContent = labelFor("X");
  document.querySelector("#o-label").textContent = labelFor("O");
  document.querySelector("#x-score").textContent = state.scores.X;
  document.querySelector("#o-score").textContent = state.scores.O;

  if (state.winner) statusEl.textContent = isEnglish ? `${labelFor(state.winner.player)} (${state.winner.player}) wins!` : `${labelFor(state.winner.player)}（${state.winner.player === "X" ? "×" : "○"}）の勝ち！`;
  else if (state.draw) statusEl.textContent = isEnglish ? "It's a draw." : "引き分けです";
  else if (state.thinking) statusEl.textContent = isEnglish ? "CPU is thinking..." : "CPUが考えています…";
  else statusEl.textContent = isEnglish ? `${labelFor(state.turn)}'s turn (${state.turn})` : `${labelFor(state.turn)}（${state.turn === "X" ? "×" : "○"}）の番です`;

  document.querySelector(".rule-icon").textContent = state.vanish ? "6" : "5";
  document.querySelector("#rule-description").innerHTML = state.vanish
    ? (isEnglish ? "<strong>Vanishing mode</strong><br />Your oldest mark disappears when you place your 6th mark." : "<strong>消えるルール</strong><br />自分の6個目を置くと、一番古いコマが消えます。")
    : (isEnglish ? "<strong>Classic mode</strong><br />Marks stay on the board. Make 5 in a row or fill all 36 spaces." : "<strong>通常ルール</strong><br />コマは消えません。5つ並べるか、36マス埋まるまで遊びます。");
  document.querySelector("#piece-guide").textContent = state.vanish
    ? (isEnglish ? "The blinking mark disappears next" : "点滅しているコマが次に消えます")
    : (isEnglish ? "Classic mode: marks do not disappear" : "コマが消えない通常の五目並べです");
}

function immediateMove(board, order, player) {
  return availableMoves(board).find((move) => checkWinner(simulateMove(board, order, player, move).board)?.player === player);
}

function centerScore(index) {
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
  const center = (SIZE - 1) / 2;
  return 10 - (Math.abs(row - center) + Math.abs(col - center));
}

function positionScore(board, player) {
  const weights = [0, 2, 12, 70, 450, 100000];
  let score = 0;
  for (const line of WIN_LINES) {
    const own = line.filter((index) => board[index] === player).length;
    const rival = line.filter((index) => board[index] === other(player)).length;
    if (!rival) score += weights[own];
    if (!own) score -= weights[rival] * 1.15;
  }
  board.forEach((mark, index) => {
    if (mark === player) score += centerScore(index);
    if (mark === other(player)) score -= centerScore(index);
  });
  return score;
}

function bestHeuristicMoves(board, order, player) {
  return availableMoves(board)
    .map((move) => ({ move, score: positionScore(simulateMove(board, order, player, move).board, player) }))
    .sort((a, b) => b.score - a.score);
}

function hardMove(cpu) {
  const ranked = bestHeuristicMoves(state.board, state.order, cpu).slice(0, 10);
  let bestScore = -Infinity;
  let bestMoves = [];
  for (const candidate of ranked) {
    const next = simulateMove(state.board, state.order, cpu, candidate.move);
    const replies = bestHeuristicMoves(next.board, next.order, state.humanSide).slice(0, 10);
    let worstReply = positionScore(next.board, cpu);
    for (const reply of replies) {
      const afterReply = simulateMove(next.board, next.order, state.humanSide, reply.move);
      const replyWin = checkWinner(afterReply.board);
      const score = replyWin?.player === state.humanSide ? -100000 : positionScore(afterReply.board, cpu);
      worstReply = Math.min(worstReply, score);
    }
    const total = worstReply + centerScore(candidate.move);
    if (total > bestScore) {
      bestScore = total;
      bestMoves = [candidate.move];
    } else if (total === bestScore) bestMoves.push(candidate.move);
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function chooseCpuMove() {
  const cpu = other(state.humanSide);
  const moves = availableMoves(state.board);
  if (state.difficulty === "easy") return moves[Math.floor(Math.random() * moves.length)];

  const winning = immediateMove(state.board, state.order, cpu);
  if (winning !== undefined) return winning;
  const blocking = immediateMove(state.board, state.order, state.humanSide);
  if (blocking !== undefined && (state.difficulty === "hard" || Math.random() < 0.85)) return blocking;

  if (state.difficulty === "hard") return hardMove(cpu);
  const ranked = bestHeuristicMoves(state.board, state.order, cpu);
  const choices = ranked.slice(0, Math.min(4, ranked.length));
  return choices[Math.floor(Math.random() * choices.length)].move;
}

function maybeCpuTurn() {
  if (state.mode !== "cpu" || state.winner || state.draw || state.turn === state.humanSide) return;
  state.thinking = true;
  render();
  window.setTimeout(() => {
    state.thinking = false;
    const move = chooseCpuMove();
    if (move !== undefined) playMove(move, state.turn);
  }, 450);
}

function resetRound(resetScore = false) {
  state.board = Array(SIZE * SIZE).fill(null);
  state.order = { X: [], O: [] };
  state.turn = "X";
  state.winner = null;
  state.draw = false;
  state.thinking = false;
  if (resetScore) state.scores = { X: 0, O: 0 };
  render();
  maybeCpuTurn();
}

cells.forEach((cell) => {
  cell.addEventListener("click", () => {
    if (playMove(Number(cell.dataset.cell), state.turn)) maybeCpuTurn();
  });
});

document.querySelectorAll("[data-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    state.mode = button.dataset.mode;
    document.querySelectorAll("[data-mode]").forEach((item) => item.classList.toggle("active", item === button));
    const isCpu = state.mode === "cpu";
    difficultySetting.classList.toggle("inactive", !isCpu);
    sideSetting.classList.toggle("inactive", !isCpu);
    difficultySetting.querySelectorAll("button").forEach((item) => { item.disabled = !isCpu; });
    sideSetting.querySelectorAll("button").forEach((item) => { item.disabled = !isCpu; });
    resetRound(true);
  });
});

document.querySelectorAll("[data-side]").forEach((button) => {
  button.addEventListener("click", () => {
    state.humanSide = button.dataset.side;
    document.querySelectorAll("[data-side]").forEach((item) => item.classList.toggle("active", item === button));
    resetRound(true);
  });
});

document.querySelectorAll("[data-difficulty]").forEach((button) => {
  button.addEventListener("click", () => {
    state.difficulty = button.dataset.difficulty;
    document.querySelectorAll("[data-difficulty]").forEach((item) => item.classList.toggle("active", item === button));
    resetRound(true);
  });
});

document.querySelectorAll("[data-vanish]").forEach((button) => {
  button.addEventListener("click", () => {
    state.vanish = button.dataset.vanish === "true";
    document.querySelectorAll("[data-vanish]").forEach((item) => item.classList.toggle("active", item === button));
    resetRound(false);
  });
});

document.querySelector("#new-game").addEventListener("click", () => resetRound(false));
document.querySelector("#year").textContent = new Date().getFullYear();
render();
