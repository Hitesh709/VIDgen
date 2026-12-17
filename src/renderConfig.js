export const supportedDurations = [6, 15, 30, 60];
export const renderFrameRate = 18;
export const renderVideoBitrate = 1_200_000;

/** Keep browser render memory and work bounded on ordinary, low-RAM devices. */
export function getRenderSettings(duration) {
  const seconds = Number(duration);
  if (!supportedDurations.includes(seconds)) {
    throw new RangeError("VIDgen supports 6, 15, 30, or 60 second clips.");
  }
  return {
    duration: seconds,
    fps: renderFrameRate,
    frames: seconds * renderFrameRate,
    videoBitsPerSecond: renderVideoBitrate,
  };
}
