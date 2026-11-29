#!/usr/bin/env node
/**
 * Mock Supabase REST endpoint (PostgREST subset) for the M06 save/resume e2e.
 * Implements exactly what src/game/saveService.ts uses against the `saves`
 * table — in memory, no network beyond localhost:
 *
 *   POST /rest/v1/saves   insert; with `Prefer: resolution=merge-duplicates`
 *                         → upsert (LWW); plain insert on an existing PK →
 *                         409 with Postgres error code 23505
 *   GET  /rest/v1/saves?select=save&code=eq.X   → [row] or []
 *
 * Not shipped, not used by the game — e2e infrastructure only.
 */

import http from 'node:http';

export function startMockSupabase(port) {
  const rows = new Map(); // code → { code, save }
  let requests = 0;

  const server = http.createServer((req, res) => {
    // CORS: the game (vite dev origin) talks to this mock cross-origin with
    // custom headers, so preflights must be answered like the real Supabase.
    res.setHeader('Access-Control-Allow-Origin', '*');
    // Echo back whatever headers the preflight asks for — the point of the
    // mock is the save protocol, not a CORS conformance test.
    const requested = req.headers['access-control-request-headers'];
    res.setHeader(
      'Access-Control-Allow-Headers',
      typeof requested === 'string' && requested ? requested : 'authorization, apikey, content-type, prefer',
    );
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      requests += 1;
      const url = new URL(req.url ?? '/', 'http://mock');
      if (url.pathname !== '/rest/v1/saves') {
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ message: 'not found' }));
        return;
      }

      if (req.method === 'POST') {
        let items;
        try {
          items = JSON.parse(body);
        } catch {
          res.writeHead(400, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ message: 'bad json' }));
          return;
        }
        const prefer = String(req.headers['prefer'] ?? '');
        const upsert = prefer.includes('resolution=merge-duplicates');
        const arr = Array.isArray(items) ? items : [items];
        for (const item of arr) {
          if (rows.has(item.code) && !upsert) {
            res.writeHead(409, { 'content-type': 'application/json' });
            res.end(
              JSON.stringify({
                code: '23505',
                message: 'duplicate key value violates unique constraint "saves_pkey"',
              }),
            );
            return;
          }
          rows.set(item.code, { code: item.code, save: item.save });
        }
        res.writeHead(201, { 'content-type': 'application/json' });
        res.end(JSON.stringify([]));
        return;
      }

      if (req.method === 'GET') {
        const codeMatch = /^eq\.(.+)$/.exec(url.searchParams.get('code') ?? '');
        const select = url.searchParams.get('select') ?? '*';
        const row = codeMatch ? rows.get(codeMatch[1]) : undefined;
        const out = row ? (select === 'save' ? [{ save: row.save }] : [row]) : [];
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(out));
        return;
      }

      res.writeHead(405, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ message: 'method not allowed' }));
    });
  });

  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => resolve({ server, rows, getRequestCount: () => requests }));
  });
}
