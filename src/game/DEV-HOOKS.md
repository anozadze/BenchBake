# Development hooks
- `window.__benchBake` is the Zustand store (development only). Use getState() and setState() for repeatable browser fixtures.
- `window.__three = { gl, scene, camera }` exposes the rendered scene for the 3D audit (development only).
- `.world[data-scene-ready="1"]` marks the first rendered frame with environment lighting.
