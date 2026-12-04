/** Shared by the editor preview AND the final render of a LIVE VIDEO (code in pilot/live/<id>/), so both look the same. */
import React, { createContext, useContext } from "react";
import { AbsoluteFill } from "remotion";

/** preview only: how sharp a 3D canvas draws (undefined = full quality, which is always the case in a render).
 *  A 3D video passes it to <ThreeCanvas {...(dpr ? { dpr } : {})}>: the small preview then needs far less drawing. */
export const LiveDpr = createContext<number | undefined>(undefined);
export const useLiveDpr = () => useContext(LiveDpr);

/** the editor page has its own font, colour and box rules that the Player would inherit and a render page would not: pin them */
const PIN: React.CSSProperties = {
  fontFamily: "'Segoe UI', Arial, sans-serif", fontSize: 16, fontWeight: 400, fontStyle: "normal", lineHeight: "normal",
  letterSpacing: "normal", textTransform: "none", textAlign: "left", color: "#000", background: "#000",
};
export const LiveFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill className="silky-live" style={PIN}>
    <style>{".silky-live, .silky-live * { box-sizing: border-box; }"}</style>
    {children}
  </AbsoluteFill>
);
