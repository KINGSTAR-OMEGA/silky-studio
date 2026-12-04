import React from "react";
import { Composition } from "remotion";
import { Pilot3Data, TOTAL_V3 } from "./v3/Pilot3";
import { DEFAULT_PROJECT } from "./v3/defaultProject";
import type { Project } from "./v3/project";

export const Root: React.FC = () => (
  <Composition id="Pilot3" component={Pilot3Data} defaultProps={{ project: DEFAULT_PROJECT }} durationInFrames={TOTAL_V3} fps={30} width={1920} height={1080} calculateMetadata={({ props }) => { const p = (props as { project: Project }).project; return { durationInFrames: Math.round(p.duration * p.fps), ...(p.picture ? { width: p.picture.width, height: p.picture.height } : {}) }; }} />
);
