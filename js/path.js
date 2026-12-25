// The route's centre line, sideways (X) and in height (Y), as smooth functions of distance.
// Everything else stays in track coordinates; only the projection bends.

const pathX = (d) => 40 * Math.sin(d / 95) * Math.sin(d / 310 + 1) + 6 * Math.sin(d / 47 + 2);
const pathY = (d) => 4 * Math.sin(d / 85 + 1) * Math.sin(d / 260) + 0.8 * Math.sin(d / 37);
const curvature = (d) => pathX(d + 1) - 2 * pathX(d) + pathX(d - 1);
const slope = (d) => pathY(d + 0.5) - pathY(d - 0.5);

export { pathX, pathY, curvature, slope };
