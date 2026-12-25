/** Fills the target. `vPoint` runs from the top left (0, 0) to the bottom right (1, 1). */
export const fullscreenVertex = /* glsl */ `#version 300 es
uniform float uFlip;
out vec2 vPoint;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vPoint = vec2(corner.x, mix(corner.y, 1.0 - corner.y, uFlip));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * Remembers where the cloak was wiped. Every frame the old wipe spreads and
 * fades a little, so the opening closes again like breath on glass.
 */
export const trailFragment = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uTrail;
uniform vec2 uSize;
uniform vec4 uStroke;
uniform float uBrush;
uniform float uFade;
in vec2 vPoint;
out vec4 color;

float distanceToStroke(vec2 point) {
  vec2 from = uStroke.xy;
  vec2 along = uStroke.zw - from;
  float t = clamp(dot(point - from, along) / max(dot(along, along), 1e-4), 0.0, 1.0);
  return distance(point, from + along * t);
}

void main() {
  vec2 texel = 1.0 / vec2(textureSize(uTrail, 0));
  float around =
    texture(uTrail, vPoint + vec2(texel.x, 0.0)).r + texture(uTrail, vPoint - vec2(texel.x, 0.0)).r +
    texture(uTrail, vPoint + vec2(0.0, texel.y)).r + texture(uTrail, vPoint - vec2(0.0, texel.y)).r;
  float old = mix(texture(uTrail, vPoint).r, around * 0.25, 0.35) - uFade;
  float fresh = 1.0 - smoothstep(uBrush * 0.25, uBrush, distanceToStroke(vPoint * uSize));
  color = vec4(max(old, fresh), 0.0, 0.0, 1.0);
}`;

/** The old photo printed in one color, with today's photo where it was wiped. */
export const cloakFragment = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uTrail;
uniform sampler2D uThen;
uniform sampler2D uNow;
uniform vec2 uSize;
uniform vec4 uPhoto;
uniform vec3 uShade;
uniform vec3 uTint;
uniform vec2 uOrigin;
uniform float uGone;
uniform float uReady;
in vec2 vPoint;
out vec4 color;

vec3 grade(vec3 photo) {
  float gray = dot(photo, vec3(0.299, 0.587, 0.114));
  vec3 vivid = mix(vec3(gray), photo, 1.8);
  // Dark enough for white letters to stay readable on top.
  return clamp((vivid - 0.45) * 0.95 + 0.34, 0.0, 1.0);
}

void main() {
  vec2 point = vPoint * uSize;
  vec2 texel = 2.0 / vec2(textureSize(uTrail, 0));
  vec2 slope = vec2(
    texture(uTrail, vPoint + vec2(texel.x, 0.0)).r - texture(uTrail, vPoint - vec2(texel.x, 0.0)).r,
    texture(uTrail, vPoint + vec2(0.0, texel.y)).r - texture(uTrail, vPoint - vec2(0.0, texel.y)).r);

  // How far outside the final opening this is, in pixels. That one has the same lip as the small ones.
  vec2 outward = point - uOrigin;
  float outside = uGone > 0.5 ? length(outward) - uGone : 1e4;
  float lip = 1.0 - smoothstep(0.0, 44.0, outside);

  float field = texture(uTrail, vPoint).r;
  float open = smoothstep(0.44, 0.48, field);
  float rim = smoothstep(0.38, 0.47, field) * (1.0 - smoothstep(0.47, 0.58, field));

  // The edge bends the photo a little, like the lip of a lens.
  vec2 bent = point - outward / max(length(outward), 1.0) * lip * lip * 26.0;
  vec2 place = uPhoto.xy + (bent - uSize * 0.5) * uPhoto.zw;
  vec3 now = grade(texture(uNow, place - slope * rim * 0.02).rgb);
  float light = texture(uThen, place + slope * rim * 0.01).r;
  vec3 cloak = mix(uShade, uTint, smoothstep(0.08, 0.95, light) * uReady);

  vec3 result = mix(cloak, now, open * uReady);
  result += rim * rim * open * 0.45 * uReady;

  result += lip * lip * 0.5;
  color = vec4(result, 1.0) * smoothstep(-6.0, 6.0, outside);
}`;
