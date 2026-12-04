/** What the editor's Player shows. Board videos and finished videos: the same composition the render uses (Pilot3Data).
 *  LIVE videos: the project's sound tracks plus the video's own code from pilot/live/<id>/, drawn live (no render). */
import React, { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender } from "remotion";
import { AudioLayers, Pilot3Data, type Pilot3Props } from "../../src/v3/Pilot3";
import { LIVE } from "../../src/live/registry.gen";
import { LiveDpr, LiveFrame } from "../../src/live/runtime";

const Problem: React.FC<{ title: string; detail: string }> = ({ title, detail }) => (
  <AbsoluteFill style={{ background: "#1b1420", color: "#ffb4b4", padding: 48, fontSize: 30, lineHeight: 1.35, justifyContent: "center", whiteSpace: "pre-wrap", overflow: "hidden" }}>
    <b style={{ fontSize: 40, color: "#fff", marginBottom: 18 }}>{title}</b>
    {detail.slice(0, 900)}
  </AbsoluteFill>
);

/** an error inside the video's own code stops the picture, never the editor */
class Guard extends React.Component<{ children: React.ReactNode }, { err: string }> {
  state = { err: "" };
  static getDerivedStateFromError(e: unknown) { return { err: String((e as Error)?.stack ?? e) }; }
  render() { return this.state.err ? <Problem title="This video's code has an error" detail={this.state.err} /> : this.props.children; }
}

const LiveScene: React.FC<{ id: string }> = ({ id }) => {
  const [C, setC] = useState<React.ComponentType | null>(null);
  const [err, setErr] = useState("");
  const load = LIVE[id];
  useEffect(() => {
    let on = true;
    const h = delayRender("live video " + id);
    setErr("");
    if (!load) setErr(`No folder pilot/live/${id} with video.tsx was found. Open the Home page once, then open the video again.`);
    else load().then((m) => { if (on) setC(() => m.default); }, (e) => { if (on) setErr(String(e)); }).finally(() => continueRender(h));
    if (!load) continueRender(h);
    return () => { on = false; };
  }, [id, load]);
  if (err) return <Problem title="The video could not be loaded" detail={err} />;
  if (!C) return <AbsoluteFill style={{ background: "#14101c", color: "#c9c3da", fontSize: 34, alignItems: "center", justifyContent: "center" }}>Loading the live video…</AbsoluteFill>;
  return <Guard><LiveFrame><C /></LiveFrame></Guard>;
};

export type EditorProps = Pilot3Props & { liveDpr?: number };
export const EditorComposition: React.FC<EditorProps> = ({ liveDpr, ...props }) => {
  const { project } = props;
  if (!project.live) return <Pilot3Data {...props} />;
  return (
    <AbsoluteFill>
      <AudioLayers project={project} sfxExternal={!!props.sfxExternal} />
      <LiveDpr.Provider value={liveDpr}><LiveScene key={project.live.id} id={project.live.id} /></LiveDpr.Provider>
    </AbsoluteFill>
  );
};
