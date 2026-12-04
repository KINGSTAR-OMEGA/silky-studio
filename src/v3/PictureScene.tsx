import React from "react";
import { AbsoluteFill, OffthreadVideo, staticFile } from "remotion";
import type { Picture } from "./project";

/** the picture of a PICTURE PROJECT: the finished video, silent (all sound comes from the project's own tracks) */
export const PictureScene: React.FC<{ picture: Picture }> = ({ picture }) => (
  <AbsoluteFill style={{ background: "#000" }}>
    <OffthreadVideo src={staticFile(picture.src)} muted pauseWhenBuffering style={{ width: "100%", height: "100%", objectFit: "contain" }} />
  </AbsoluteFill>
);
