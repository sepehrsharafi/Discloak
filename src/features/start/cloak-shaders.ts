/** Fills the canvas. `vPoint` runs from the top left (0, 0) to the bottom right (1, 1). */
export const fullscreenVertex = /* glsl */ `#version 300 es
out vec2 vPoint;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vPoint = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * A piece of the city in 1924, printed in blue on a row of slats, in front of
 * the same piece today, in its natural colors. The slats stand side by side on
 * a wide screen and lie on top of each other on a narrow one. All lengths are
 * in CSS pixels.
 */
export const cloakFragment = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uThen;
uniform sampler2D uNow;
/** The lot of the building site. */
uniform sampler2D uLot;
uniform vec2 uSize;
uniform float uRatio;
/** Where in the photos the top left of the screen is, and how much of them a pixel covers. */
uniform vec4 uView;
/** Where the loaded piece of each photo starts, and which share of the width it is. */
uniform vec2 uThenCrop;
uniform vec2 uNowCrop;
uniform vec2 uLotCrop;
uniform vec3 uShade;
uniform vec3 uTint;
/** How far the words reach, from the left or from the bottom. */
uniform float uWords;
/** How far down the name of the site reaches. */
uniform float uName;
/** Whether the slats stand side by side. */
uniform bool uAcross;
uniform float uSlat;
/** Where the building site is, in the direction of the slats. */
uniform float uSite;
/** How far the opening and the owner's light have come, from 0 to 1. */
uniform float uOpening;
uniform float uLight;
/** How much darker it is around the lot, once that is lit. */
uniform float uDim;
/** How much is there of the old photo. */
uniform float uReady;
/** Where the last opening starts, and how far it has come. */
uniform float uOrigin;
uniform float uGone;
in vec2 vPoint;
out vec4 color;

const vec3 COBALT = vec3(0.165, 0.192, 1.0);
const vec3 YELLOW = vec3(1.0, 0.886, 0.122);
/** How many slats turn at the same time. */
const float TURNING = 14.0;

vec2 inCrop(vec2 place, vec2 crop) {
  return vec2((place.x - crop.x) / crop.y, place.y);
}

float grayOf(vec3 photo) {
  return dot(photo, vec3(0.299, 0.587, 0.114));
}

float ramp(float from, float to, float value) {
  return clamp((value - from) / max(to - from, 0.0001), 0.0, 1.0);
}

/** Whether a point is in the open part of its slat, with an edge as sharp as the screen allows. */
float openAt(float along, float share) {
  float edge = (share * uSlat - along) * uRatio;
  return share <= 0.0 ? 0.0 : share >= 1.0 ? 1.0 : clamp(edge + 0.5, 0.0, 1.0);
}

/** How far a slat has turned, when they turn one after the other. */
float turned(float before, float progress) {
  float share = ramp(0.0, uSlat * TURNING, progress * ((uAcross ? uSize.x : uSize.y) + uSlat * TURNING) - before);
  return share * share * (3.0 - 2.0 * share);
}

/** A small version of the lot, whose pixels reach farther than the line around it. */
const float NEARBY = 4.0;

/** A thin line around the lot, so a small one is easy to find too. */
float outlineAt(vec2 place) {
  vec2 across = dFdx(place);
  vec2 down = dFdy(place);
  // Most of the screen is nowhere near the lot, and has nothing to look for.
  if (textureLod(uLot, place, NEARBY).r == 0.0) return 0.0;
  float found = 0.0;
  for (int i = 0; i < 12; i++) {
    float turn = float(i) * 0.5236;
    vec2 beside = vec2(cos(turn), sin(turn)) * 2.0 * uView.zw / vec2(uLotCrop.y, 1.0);
    found = max(found, textureGrad(uLot, place + beside, across, down).r);
  }
  return found;
}

void main() {
  vec2 point = vPoint * uSize;
  vec2 place = uView.xy + point * uView.zw;
  float position = uAcross ? point.x : point.y;
  float slat = floor(position / uSlat);
  float along = position - slat * uSlat;
  float middle = (slat + 0.5) * uSlat;
  // The site comes first: from the right on a wide screen, from the top on a narrow one.
  float before = uAcross ? uSize.x - middle : middle;

  // Behind the words, the city steps back and goes out of focus.
  float words = uAcross
    ? 1.0 - smoothstep(uWords * 0.85, uWords * 1.8, point.x)
    : max(smoothstep(uSize.y - uWords * 1.3, uSize.y - uWords * 0.85, point.y), 1.0 - smoothstep(uName * 0.6, uName * 2.2, point.y));

  vec3 photo = texture(uNow, inCrop(place, uNowCrop), words * 0.8 - 0.5).rgb;
  photo = clamp((photo - 0.42) * 1.08 + 0.45, 0.0, 1.0);
  // The owner's light spreads from the lot.
  float lit = turned(abs(middle - uSite), uLight);
  float light = openAt(along, lit);
  // Once the owner is named, everything else makes room for the lot.
  vec3 now = mix(photo, mix(vec3(grayOf(photo)), photo, 0.5) * 0.74, light * uDim);
  vec2 lotPlace = inCrop(place, uLotCrop);
  float lot = texture(uLot, lotPlace).r;
  now = mix(now, vec3(1.0), outlineAt(lotPlace) * (1.0 - lot));
  now = mix(now, mix(COBALT, YELLOW, light) * (0.86 + 0.2 * grayOf(photo)), lot * 0.94);
  now *= 1.0 - words * 0.62;

  float old = texture(uThen, inCrop(place, uThenCrop), words * 0.8).r;
  vec3 then = mix(uShade, uTint, smoothstep(0.1, 1.0, old) * uReady * (1.0 - words * 0.45));

  float share = turned(before, uOpening);
  // A slat throws a shadow on what it uncovers.
  now *= 1.0 - 0.45 * exp(-(share * uSlat - along) / 4.0) * step(share, 0.999);
  float gone = openAt(along, ramp(0.0, uSlat * 9.0, uGone - abs(middle - uOrigin)));
  color = vec4(mix(then, now, openAt(along, share)), 1.0) * (1.0 - gone);
}`;
