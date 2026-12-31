import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

const DEFAULT_PATH = "C:\\agent\\engines\\stockfish\\stockfish\\stockfish-windows-x86-64-universal.exe";

export function stockfishPath() {
  const path = process.env.STOCKFISH_PATH || DEFAULT_PATH;
  return existsSync(path) ? path : null;
}

export function safeFen(fen) {
  const text = String(fen || "").trim();
  if (!text || text.length > 120 || /[\r\n]/.test(text)) return null;
  if (!/^[prnbqkPRNBQK1-8/]+ [wb] (-|[KQkq]+) (-|[a-h][36]) \d+ \d+$/.test(text)) return null;
  return text;
}

export function analyseFen(fen, depth = 12) {
  const path = stockfishPath();
  if (!path) return Promise.reject(new Error("Stockfish ist nicht installiert."));
  const safe = safeFen(fen);
  if (!safe) return Promise.reject(new Error("Diese Stellung konnte ich nicht lesen."));
  return new Promise((resolve, reject) => {
    const engine = spawn(path, [], { stdio: ["pipe", "pipe", "pipe"] });
    let buffer = "";
    let score = null;
    let pv = [];
    const timer = setTimeout(() => {
      engine.kill();
      reject(new Error("Stockfish hat zu lange gebraucht."));
    }, 15000);
    engine.stdout.on("data", (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (const line of lines) {
        const mate = line.match(/score mate (-?\d+)/);
        const cp = line.match(/score cp (-?\d+)/);
        const linePv = line.match(/ pv (.+)$/);
        if (mate) score = { type: "mate", value: Number(mate[1]) };
        else if (cp) score = { type: "cp", value: Number(cp[1]) };
        if (linePv) pv = linePv[1].trim().split(/\s+/);
        if (line.startsWith("bestmove ")) {
          clearTimeout(timer);
          const best = line.split(/\s+/)[1];
          engine.kill();
          resolve({ best, score, pv, engine: "Stockfish 19" });
        }
      }
    });
    engine.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    engine.stdin.write("uci\nisready\n");
    engine.stdin.write(`position fen ${safe}\n`);
    engine.stdin.write(`go depth ${depth}\n`);
  });
}
