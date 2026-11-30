#!/usr/bin/env node
/**
 * Mock Supabase REST endpoint (PostgREST subset) for the M06 save/resume e2e
 * and the M07 scoreboard e2e. Implements exactly what src/game/saveService.ts
 * and src/game/scoreService.ts use — in memory, no network beyond localhost:
 *
 *   POST /rest/v1/saves   insert; with `Prefer: resolution=merge-duplicates`
 *                         → upsert (LWW); plain insert on an existing PK →
 *                         409 with Postgres error code 23505
 *   GET  /rest/v1/saves?select=save&code=eq.X   → [row] or []
 *
 *   POST /rest/v1/scores  append-only insert (M07); check-constrained shape
 *   GET  /rest/v1/scoreboard?select=*&order=final_score.desc,created_at.asc
 *                         [&code=eq.X][&limit=N]
 *                         → the best row per code (the real view's semantics)
 *
 *   POST /rest/v1/room_events  append-only insert (M15); check-constrained
 *                              shape (mirrors 20261130_rooms.sql)
 *   GET  /rest/v1/room_live?select=*&room=eq.X&order=created_at.desc[&limit=N]
 *                         → the newest event per player_code, a FINISH always
 *                           beating progress rows, newest first (the real
 *                           view's distinct-on semantics)
 *
 *   GET  /__mock/debug    → raw rows + request counts (e2e assertions only)
 *
 * Not shipped, not used by the game — e2e infrastructure only.
 */

import http from "node:http";

export function startMockSupabase(port) {
  const rows = new Map(); // code → { code, save }
  const scoreRows = []; // append-only score rows (M07)
  const scoreLog = []; // every POST body, in order (for assertions)
  const roomRows = []; // append-only room events (M15)
  const roomLog = []; // every POST body, in order (for assertions)
  let requests = 0;

  /** The real `scoreboard` view: best row per code (final_score desc, then
   * certified wins an otherwise-equal tie — M09's certification repost —
   * then earlier created_at), as an ordered list. */
  function scoreboardRows() {
    const best = new Map();
    for (const row of scoreRows) {
      const prev = best.get(row.code);
      if (
        !prev ||
        row.final_score > prev.final_score ||
        (row.final_score === prev.final_score &&
          row.certification === true &&
          prev.certification !== true) ||
        (row.final_score === prev.final_score &&
          row.certification === prev.certification &&
          row.created_at < prev.created_at)
      ) {
        best.set(row.code, row);
      }
    }
    return [...best.values()].sort(
      (a, b) =>
        b.final_score - a.final_score ||
        (b.certification === true) - (a.certification === true) ||
        a.created_at.localeCompare(b.created_at) ||
        a.code.localeCompare(b.code),
    );
  }

  const server = http.createServer((req, res) => {
    // CORS: the game (vite dev origin) talks to this mock cross-origin with
    // custom headers, so preflights must be answered like the real Supabase.
    res.setHeader("Access-Control-Allow-Origin", "*");
    // Echo back whatever headers the preflight asks for — the point of the
    // mock is the save protocol, not a CORS conformance test.
    const requested = req.headers["access-control-request-headers"];
    res.setHeader(
      "Access-Control-Allow-Headers",
      typeof requested === "string" && requested
        ? requested
        : "authorization, apikey, content-type, prefer",
    );
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    );

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      requests += 1;
      const url = new URL(req.url ?? "/", "http://mock");

      if (url.pathname === "/__mock/debug" && req.method === "GET") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            requests,
            saves: [...rows.keys()],
            scores: scoreRows,
            scoreLog,
            rooms: roomRows,
            roomLog,
          }),
        );
        return;
      }

      if (url.pathname === "/rest/v1/saves") {
        if (req.method === "POST") {
          let items;
          try {
            items = JSON.parse(body);
          } catch {
            res.writeHead(400, { "content-type": "application/json" });
            res.end(JSON.stringify({ message: "bad json" }));
            return;
          }
          const prefer = String(req.headers["prefer"] ?? "");
          const upsert = prefer.includes("resolution=merge-duplicates");
          const arr = Array.isArray(items) ? items : [items];
          for (const item of arr) {
            if (rows.has(item.code) && !upsert) {
              res.writeHead(409, { "content-type": "application/json" });
              res.end(
                JSON.stringify({
                  code: "23505",
                  message:
                    'duplicate key value violates unique constraint "saves_pkey"',
                }),
              );
              return;
            }
            rows.set(item.code, { code: item.code, save: item.save });
          }
          res.writeHead(201, { "content-type": "application/json" });
          res.end(JSON.stringify([]));
          return;
        }

        if (req.method === "GET") {
          const codeMatch = /^eq\.(.+)$/.exec(
            url.searchParams.get("code") ?? "",
          );
          const select = url.searchParams.get("select") ?? "*";
          const row = codeMatch ? rows.get(codeMatch[1]) : undefined;
          const out = row
            ? select === "save"
              ? [{ save: row.save }]
              : [row]
            : [];
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify(out));
          return;
        }

        res.writeHead(405, { "content-type": "application/json" });
        res.end(JSON.stringify({ message: "method not allowed" }));
        return;
      }

      /* ---------------- M07: scores table (append-only) + scoreboard view -- */

      if (url.pathname === "/rest/v1/scores" && req.method === "POST") {
        let items;
        try {
          items = JSON.parse(body);
        } catch {
          res.writeHead(400, { "content-type": "application/json" });
          res.end(JSON.stringify({ message: "bad json" }));
          return;
        }
        const arr = Array.isArray(items) ? items : [items];
        // The DB check constraints, mirrored loosely: bound the SHAPE of rows.
        for (const item of arr) {
          const ok =
            typeof item.code === "string" &&
            /^[0-9A-HJKMNP-TV-Z]{4}$/.test(item.code) &&
            (item.name === null ||
              item.name === undefined ||
              (typeof item.name === "string" &&
                item.name.length >= 2 &&
                item.name.length <= 20)) &&
            Number.isInteger(item.final_score) &&
            item.final_score >= 0 &&
            item.final_score <= 100;
          if (!ok) {
            res.writeHead(400, { "content-type": "application/json" });
            res.end(
              JSON.stringify({
                code: "23514",
                message: "new row violates check constraint",
              }),
            );
            return;
          }
        }
        for (const item of arr) {
          scoreLog.push(item);
          scoreRows.push({
            id: scoreRows.length + 1,
            code: item.code,
            name: item.name ?? null,
            final_score: item.final_score,
            rounds_won: item.rounds_won ?? 0,
            rounds_lost: item.rounds_lost ?? 0,
            duration_seconds: item.duration_seconds ?? 0,
            certification: item.certification === true,
            created_at: new Date().toISOString(),
          });
        }
        res.writeHead(201, { "content-type": "application/json" });
        res.end(JSON.stringify([]));
        return;
      }

      if (url.pathname === "/rest/v1/scoreboard" && req.method === "GET") {
        let out = scoreboardRows();
        const codeMatch = /^eq\.(.+)$/.exec(url.searchParams.get("code") ?? "");
        if (codeMatch) out = out.filter((r) => r.code === codeMatch[1]);
        const limit = parseInt(url.searchParams.get("limit") ?? "", 10);
        if (Number.isInteger(limit) && limit > 0) out = out.slice(0, limit);
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(out));
        return;
      }

      /* ------------- M15: room_events (append-only) + room_live view ------- */

      if (url.pathname === "/rest/v1/room_events" && req.method === "POST") {
        let items;
        try {
          items = JSON.parse(body);
        } catch {
          res.writeHead(400, { "content-type": "application/json" });
          res.end(JSON.stringify({ message: "bad json" }));
          return;
        }
        const arr = Array.isArray(items) ? items : [items];
        // The DB check constraints, mirrored loosely (20261130_rooms.sql).
        const okShape = (item) =>
          typeof item.room === "string" &&
          /^[a-z0-9_-]{1,40}$/.test(item.room) &&
          typeof item.player_code === "string" &&
          /^[0-9A-HJKMNP-TV-Z]{4}$/.test(item.player_code) &&
          (item.player_name === null ||
            item.player_name === undefined ||
            (typeof item.player_name === "string" &&
              item.player_name.length >= 2 &&
              item.player_name.length <= 20)) &&
          (item.kind === "progress" || item.kind === "finished") &&
          (item.round_index === null ||
            item.round_index === undefined ||
            (Number.isInteger(item.round_index) &&
              item.round_index >= 0 &&
              item.round_index <= 9)) &&
          (item.round_label === null ||
            item.round_label === undefined ||
            (typeof item.round_label === "string" &&
              item.round_label.length <= 40)) &&
          (item.final_score === null ||
            item.final_score === undefined ||
            (Number.isInteger(item.final_score) &&
              item.final_score >= 0 &&
              item.final_score <= 100)) &&
          (item.source === undefined || ["player", "manual"].includes(item.source));
        for (const item of arr) {
          if (!okShape(item)) {
            res.writeHead(400, { "content-type": "application/json" });
            res.end(
              JSON.stringify({
                code: "23514",
                message: "new row violates check constraint",
              }),
            );
            return;
          }
        }
        for (const item of arr) {
          roomLog.push(item);
          roomRows.push({
            id: roomRows.length + 1,
            room: item.room,
            player_code: item.player_code,
            player_name: item.player_name ?? null,
            kind: item.kind,
            round_index: item.round_index ?? null,
            round_label: item.round_label ?? null,
            final_score: item.final_score ?? null,
            rounds_won: item.rounds_won ?? null,
            rounds_lost: item.rounds_lost ?? null,
            duration_seconds: item.duration_seconds ?? null,
            certification: item.certification === true,
            source: item.source ?? "player",
            created_at: new Date().toISOString(),
          });
        }
        res.writeHead(201, { "content-type": "application/json" });
        res.end(JSON.stringify([]));
        return;
      }

      if (url.pathname === "/rest/v1/room_live" && req.method === "GET") {
        const roomMatch = /^eq\.(.+)$/.exec(url.searchParams.get("room") ?? "");
        let out = roomMatch ? roomRows.filter((r) => r.room === roomMatch[1]) : [...roomRows];
        // The real view: newest event per player_code, FINISH beats progress
        // ("never let a late progress update replace a final result").
        const best = new Map();
        for (const row of out) {
          const prev = best.get(row.player_code);
          const rowFinished = row.kind === "finished";
          const prevFinished = prev ? prev.kind === "finished" : false;
          if (
            !prev ||
            (rowFinished && !prevFinished) ||
            (rowFinished === prevFinished && row.created_at > prev.created_at)
          ) {
            best.set(row.player_code, row);
          }
        }
        out = [...best.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
        const limit = parseInt(url.searchParams.get("limit") ?? "", 10);
        if (Number.isInteger(limit) && limit > 0) out = out.slice(0, limit);
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(out));
        return;
      }

      res.writeHead(404, { "content-type": "application/json" });
      res.end(JSON.stringify({ message: "not found" }));
    });
  });

  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () =>
      resolve({
        server,
        rows,
        getRequestCount: () => requests,
        getScoreRows: () => [...scoreRows],
        getScoreLog: () => [...scoreLog],
        getSaveRows: () => [...rows.keys()],
        getRoomRows: () => [...roomRows],
        getRoomLog: () => [...roomLog],
      }),
    );
  });
}
