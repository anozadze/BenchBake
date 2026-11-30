import { useEffect, useState } from 'react';

import {
  BUILD_STAMP,
  VERSION_JSON_PATH,
  canCheckNow,
  fetchDeployedVersion,
  isUpdateAvailable,
} from '../game/versionCheck';

/**
 * VersionToast — stale-shell detection (cache-busting follow-up).
 *
 * The app fetches <base>/version.json once on load and again on
 * visibilitychange (throttled to at most one check per 60s; see
 * versionCheck.ts). When the deployed stamp differs from the running
 * BUILD_STAMP, a non-blocking, dismissible toast offers "tap to update"
 * (location.reload()). Offline / fetch failure / malformed payload are
 * silent no-ops.
 *
 * STYLE.md: Panel card language (--panel, --wb-border hairline, --wb-shadow),
 * --choc/--cocoa text (§9 floors), primary action = --wb-shade fill + white
 * label (4.78:1, §12), ≥44px targets, aria-live="polite" region so the
 * announcement reaches screen readers. Mounted once in main.tsx, above
 * every route.
 */
export function VersionToast() {
  const [updateAvailable, setUpdateAvailable] = useState(false);

  useEffect(() => {
    let alive = true;
    let lastCheckAt = 0;

    async function check() {
      const now = Date.now();
      if (!canCheckNow(lastCheckAt, now)) return;
      lastCheckAt = now;
      const url = `${import.meta.env.BASE_URL}${VERSION_JSON_PATH}`;
      const remote = await fetchDeployedVersion(url);
      if (alive && isUpdateAvailable(BUILD_STAMP, remote)) setUpdateAvailable(true);
    }

    void check(); // on tab load
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div aria-live="polite" style={{ position: 'fixed', inset: 'auto 0 0 0', zIndex: 30, pointerEvents: 'none' }}>
      {updateAvailable && (
        <div
          role="status"
          data-testid="version-toast"
          className="bb-pop-in"
          style={{
            pointerEvents: 'auto',
            margin: '0 auto 16px',
            maxWidth: 340,
            padding: '12px 14px',
            background: 'var(--panel)',
            borderRadius: 18,
            border: '1.5px solid var(--wb-border)',
            boxShadow: 'var(--wb-shadow)',
            display: 'grid',
            gap: 10,
          }}
        >
          <strong
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: 15,
              color: 'var(--choc)',
            }}
          >
            New version available 🍞
          </strong>
          <span style={{ fontSize: 13, color: 'var(--cocoa)' }}>
            A fresh bake is on the server — reload to get it.
          </span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              data-testid="version-update"
              onClick={() => window.location.reload()}
              style={{
                minHeight: 44,
                padding: '8px 14px',
                cursor: 'pointer',
                border: 'none',
                borderRadius: 14,
                background: 'var(--wb-shade)', /* white label = 4.78:1 (§9, M12) */
                boxShadow: '0 3px 0 var(--wb-deep)',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: 14,
                color: '#ffffff',
              }}
            >
              Tap to update
            </button>
            <button
              type="button"
              data-testid="version-dismiss"
              aria-label="Dismiss the update notice"
              onClick={() => setUpdateAvailable(false)}
              style={{
                minHeight: 44,
                minWidth: 44,
                padding: '8px 14px',
                cursor: 'pointer',
                border: 'none',
                borderRadius: 14,
                background: 'var(--panel-soft)',
                boxShadow: '0 3px 0 var(--tan)',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: 14,
                color: 'var(--cocoa)',
              }}
            >
              Later
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
