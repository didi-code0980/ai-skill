import { useMock, USE_MOCK } from "../../lib/env";
import { FONT_MONO } from "../theme";

/** Global mock-mode banner — renders a thin strip when USE_MOCK=true.
 *  Place this inside the layout root so it shows on every protected page. */
export function MockBanner() {
  if (!USE_MOCK) return null;
  return (
    <div
      style={{
        height: 24,
        background: "#F59E0B",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 11,
        fontFamily: FONT_MONO,
        fontWeight: 500,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        flexShrink: 0,
      }}
    >
      <span style={{ display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: "#fff", marginRight: 6 }} />
      Mock Mode — Data is simulated
    </div>
  );
}

/** Small pill badge for page headers / cards. Shows whenever the
 *  given feature (or the global toggle) is in mock mode. */
export function MockBadge({ feature }: { feature?: string }) {
  const mocked = useMock(feature);
  if (!mocked) return null;
  return (
    <span
      style={{
        fontSize: 10,
        fontFamily: FONT_MONO,
        fontWeight: 500,
        padding: "2px 8px",
        borderRadius: 10,
        background: "rgba(245,158,11,0.12)",
        color: "#B45309",
        border: "1px solid rgba(245,158,11,0.35)",
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        whiteSpace: "nowrap",
      }}
    >
      Mock
    </span>
  );
}

/** Corner badge for standalone auth pages (login, forgot-password, etc.) */
export function MockCornerBadge() {
  if (!USE_MOCK) return null;
  return (
    <div
      style={{
        position: "fixed",
        top: 10,
        right: 10,
        zIndex: 100,
        padding: "4px 10px",
        borderRadius: 6,
        background: "rgba(245,158,11,0.12)",
        color: "#B45309",
        border: "1px solid rgba(245,158,11,0.35)",
        fontSize: 10,
        fontFamily: FONT_MONO,
        fontWeight: 500,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
      }}
    >
      Mock Mode
    </div>
  );
}
