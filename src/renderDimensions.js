export const VIDEO_DIMENSIONS = Object.freeze({
  "16:9": [640, 360],
  "9:16": [360, 640],
  "1:1": [480, 480],
  "3:2": [640, 426],
});

export function getCanvasDimensions(aspectRatio = "3:2") {
  const [width, height] = VIDEO_DIMENSIONS[aspectRatio] || VIDEO_DIMENSIONS["3:2"];
  return { width, height };
}
