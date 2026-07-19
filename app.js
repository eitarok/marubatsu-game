const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const state = {
  board: Array(9).fill(null),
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

const isEnglish = document.documentElement.lang === "en";

const cells = [...document.querySelectorAll(".cell")];
const statusEl = document.querySelector("#status");
const xLabel = document.querySelector("#x-label");
const oLabel = document.querySelector("#o-label");
const difficultySetting = document.querySelector("#difficulty-setting");
const sideSetting = document.querySelector("#side-setting");

function other(player) {
  return player === "X" ? "O" : "X";
}

function checkWinner(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { player: board[a], line };
    }
  }
  return null;
}

function simulateMove(board, order, player, index, vanish = state.vanish) {
  const nextBoard = [...board];
  const nextOrder = { X: [...order.X], O: [...order.O] };

  if (vanish && nextOrder[player].length >= 3) {
    const oldest = nextOrder[player].shift();
    nextBoard[oldest] = null;
  }
  nextBoard[index] = player;
  nextOrder[player].push(index);
  return { board: nextBoard, order: nextOrder };
}

function availableMoves(board) {
  return board.map((value, index) => value ? null : index).filter(Number.isInteger);
}

function playMove(index, player) {
  if (state.board[index] || state.winner || state.draw || state.thinking || player !== state.turn) return false;
  const result = simulateMove(state.board, state.order, player, index);
  state.board = result.board;
  state.order = result.order;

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

function labelFor(player) {
  if (state.mode === "human") return player === "X" ? (isEnglish ? "Player 1" : "プレイヤー1") : (isEnglish ? "Player 2" : "プレイヤー2");
  return player === state.humanSide ? (isEnglish ? "You" : "あなた") : "CPU";
}

function render() {
  cells.forEach((cell, index) => {
    const value = state.board[index];
    cell.textContent = value === "X" ? "×" : value === "O" ? "○" : "";
    cell.className = "cell";
    if (value) cell.classList.add(value.toLowerCase());
    const isNextToVanish = (state.order.X.length >= 3 && state.order.X[0] === index)
      || (state.order.O.length >= 3 && state.order.O[0] === index);
    if (state.vanish && isNextToVanish) cell.classList.add("oldest");
    if (state.winner?.line.includes(index)) cell.classList.add("win");
    cell.disabled = Boolean(value || state.winner || state.draw || state.thinking || (state.mode === "cpu" && state.turn !== state.humanSide));
    const cellName = cell.getAttribute("aria-label").split(/[、,]/)[0];
    const markName = value ? (value === "X" ? (isEnglish ? "cross" : "バツ") : (isEnglish ? "circle" : "マル")) : (isEnglish ? "empty" : "空き");
    cell.setAttribute("aria-label", `${cellName}${isEnglish ? ", " : "、"}${markName}`);
  });

  xLabel.textContent = labelFor("X");
  oLabel.textContent = labelFor("O");
  document.querySelector("#x-score").textContent = state.scores.X;
  document.querySelector("#o-score").textContent = state.scores.O;

  if (state.winner) {
    statusEl.textContent = isEnglish ? `${labelFor(state.winner.player)} (${state.winner.player === "X" ? "X" : "O"}) wins!` : `${labelFor(state.winner.player)}（${state.winner.player === "X" ? "×" : "○"}）の勝ち！`;
  } else if (state.draw) {
    statusEl.textContent = isEnglish ? "It's a draw." : "引き分けです";
  } else if (state.thinking) {
    statusEl.textContent = isEnglish ? "CPU is thinking..." : "CPUが考えています…";
  } else {
    statusEl.textContent = isEnglish ? `${labelFor(state.turn)}'s turn (${state.turn})` : `${labelFor(state.turn)}（${state.turn === "X" ? "×" : "○"}）の番です`;
  }

  document.querySelector(".rule-icon").textContent = state.vanish ? "4" : "3";
  document.querySelector("#rule-description").innerHTML = state.vanish
    ? (isEnglish ? "<strong>Vanishing mode</strong><br />Your oldest mark disappears when you place your 4th mark." : "<strong>消えるルール</strong><br />自分の4個目を置くと、一番古いコマが消えます。")
    : (isEnglish ? "<strong>Classic mode</strong><br />Marks stay on the board. Make 3 in a row or fill all 9 spaces." : "<strong>通常ルール</strong><br />コマは消えません。3つ並べるか、9マス埋まるまで遊びます。");
  document.querySelector("#piece-guide").textContent = state.vanish
    ? (isEnglish ? "The blinking mark disappears next" : "点滅しているコマが次に消えます")
    : (isEnglish ? "Classic mode: marks do not disappear" : "コマが消えない通常のマルバツです");
}

function immediateWinningMove(board, order, player) {
  return availableMoves(board).find((move) => {
    const next = simulateMove(board, order, player, move);
    return checkWinner(next.board)?.player === player;
  });
}

function positionalScore(move) {
  if (move === 4) return 4;
  if ([0, 2, 6, 8].includes(move)) return 2;
  return 1;
}

function evaluate(board, cpu) {
  const winner = checkWinner(board);
  if (winner) return winner.player === cpu ? 100 : -100;
  let score = 0;
  for (const line of WIN_LINES) {
    const marks = line.map((index) => board[index]);
    const cpuCount = marks.filter((mark) => mark === cpu).length;
    const humanCount = marks.filter((mark) => mark === other(cpu)).length;
    if (!humanCount) score += cpuCount * cpuCount;
    if (!cpuCount) score -= humanCount * humanCount;
  }
  return score;
}

function minimax(board, order, turn, cpu, depth, alpha, beta, seen) {
  const win = checkWinner(board);
  if (win) return win.player === cpu ? 1000 + depth : -1000 - depth;
  if (depth === 0) return evaluate(board, cpu);

  const key = `${board.map((v) => v || "-").join("")}|${order.X.join("")}|${order.O.join("")}|${turn}|${depth}`;
  if (seen.has(key)) return evaluate(board, cpu);
  seen.add(key);

  const maximizing = turn === cpu;
  let best = maximizing ? -Infinity : Infinity;
  const moves = availableMoves(board).sort((a, b) => positionalScore(b) - positionalScore(a));
  if (moves.length === 0) return 0;

  for (const move of moves) {
    const next = simulateMove(board, order, turn, move);
    const score = minimax(next.board, next.order, other(turn), cpu, depth - 1, alpha, beta, new Set(seen));
    best = maximizing ? Math.max(best, score) : Math.min(best, score);
    if (maximizing) alpha = Math.max(alpha, best);
    else beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

function chooseCpuMove() {
  const cpu = other(state.humanSide);
  const moves = availableMoves(state.board);
  if (state.difficulty === "easy") return moves[Math.floor(Math.random() * moves.length)];

  const winning = immediateWinningMove(state.board, state.order, cpu);
  if (winning !== undefined) return winning;

  const block = immediateWinningMove(state.board, state.order, state.humanSide);
  if (block !== undefined && (state.difficulty === "hard" || Math.random() < 0.78)) return block;

  if (state.difficulty === "normal") {
    const ranked = [...moves].sort((a, b) => positionalScore(b) - positionalScore(a));
    return Math.random() < 0.72 ? ranked[0] : ranked[Math.floor(Math.random() * ranked.length)];
  }

  let bestScore = -Infinity;
  let bestMoves = [];
  for (const move of moves) {
    const next = simulateMove(state.board, state.order, cpu, move);
    const score = minimax(next.board, next.order, state.humanSide, cpu, 7, -Infinity, Infinity, new Set());
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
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
  state.board = Array(9).fill(null);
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
    const index = Number(cell.dataset.cell);
    if (playMove(index, state.turn)) maybeCpuTurn();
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
