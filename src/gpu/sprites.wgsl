// The textures and the colour of each sprite are premultiplied, so a texel
// times the colour gives a premultiplied pixel. The recolours are close to the
// game, not exact: simple float maths with no lookup tables.

struct View {
  size: vec2f,
  time: f32,
}

struct Sprite {
  @location(0) place: vec4f,
  @location(1) source: vec4u,
  @location(2) colour: vec4f,
  @location(3) flags: u32,
  @location(4) rotation: f32,
  @location(5) timeOffset: f32,
  @location(6) mask: vec2u,
  @location(7) colour2: vec4f,
}

// Compatibility mode has no "first" vertex for flat values, so they use
// "either".
struct Corner {
  @builtin(position) position: vec4f,
  @location(0) texel: vec2f,
  @location(1) @interpolate(flat, either) source: vec4u,
  @location(2) @interpolate(flat, either) colour: vec4f,
  @location(3) @interpolate(flat, either) flags: u32,
  @location(4) @interpolate(flat, either) mask: vec2u,
  @location(5) @interpolate(flat, either) colour2: vec4f,
}

const flipFlag = 1u;
const mapFlag = 2u;
const modeShift = 2u;
const modeBits = 3u;
const rowShift = 16u;

const solidMode = 1u;
const keysMode = 2u;
const paintMode = 3u;

const keyStep = 32.0;
const keyCount = 8;

@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var atlasTexels: texture_2d<f32>;
@group(0) @binding(2) var mapTexels: texture_2d<f32>;
@group(0) @binding(3) var recolourTable: texture_2d<f32>;

@vertex
fn vertexMain(@builtin(vertex_index) index: u32, sprite: Sprite) -> Corner {
  let corner = vec2f(f32(index & 1u), f32(index >> 1u));
  let size = sprite.place.zw;
  let fromMiddle = (corner - 0.5) * size;
  let turn = vec2f(cos(sprite.rotation), sin(sprite.rotation));
  let pixel = sprite.place.xy + size * 0.5 + vec2f(
    fromMiddle.x * turn.x - fromMiddle.y * turn.y,
    fromMiddle.x * turn.y + fromMiddle.y * turn.x,
  );

  var texelCorner = corner;

  if ((sprite.flags & flipFlag) != 0u) {
    texelCorner.x = 1.0 - corner.x;
  }

  var out: Corner;

  out.position = vec4f(pixel / view.size * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), 0.0, 1.0);
  out.texel = texelCorner * vec2f(sprite.source.zw);
  out.source = sprite.source;
  out.colour = sprite.colour;
  out.flags = sprite.flags;
  out.mask = sprite.mask;
  out.colour2 = sprite.colour2;

  return out;
}

// The fill keeps the alpha of the pixel, so the sprite keeps its shape.
// fill.a is how much of the fill shows.
fn solid(base: vec4f, fill: vec4f) -> vec4f {
  return vec4f(mix(base.rgb, fill.rgb * base.a, fill.a), base.a);
}

// A key pixel takes the colour of its key with its alpha, not mixed.
fn keyed(texel: vec4f, maskAt: vec2i, row: i32) -> vec4f {
  let key = i32(round(textureLoad(atlasTexels, maskAt, 0).r * 255.0 / keyStep)) - 1;

  if (key < 0 || key >= keyCount) {
    return texel;
  }

  let colour = textureLoad(recolourTable, vec2i(key, row), 0);

  return vec4f(colour.rgb * colour.a, colour.a);
}

fn hueChannel(n: f32, hue: f32, saturation: f32, lightness: f32) -> f32 {
  let k = (n + hue / 30.0) % 12.0;
  let a = saturation * min(lightness, 1.0 - lightness);

  return lightness - a * max(-1.0, min(min(k - 3.0, 9.0 - k), 1.0));
}

fn hslToRgb(hue: f32, saturation: f32, lightness: f32) -> vec3f {
  return vec3f(
    hueChannel(0.0, hue, saturation, lightness),
    hueChannel(8.0, hue, saturation, lightness),
    hueChannel(4.0, hue, saturation, lightness),
  );
}

// The game takes all the colour out of the pixel and keeps its lightness,
// then gives it the hue and the saturation of the paint and shifts the
// lightness. The region is the 1 full channel of the mask pixel.
fn painted(texel: vec4f, maskAt: vec2i, row: i32) -> vec4f {
  let mask = textureLoad(atlasTexels, maskAt, 0);
  let isOn = step(vec3f(0.5), mask.rgb);

  if (mask.a < 0.5 || dot(isOn, vec3f(1.0)) != 1.0 || texel.a <= 0.0) {
    return texel;
  }

  let paint = textureLoad(recolourTable, vec2i(i32(dot(isOn, vec3f(0.0, 1.0, 2.0))), row), 0);

  if (paint.a == 0.0) {
    return texel;
  }

  let rgb = texel.rgb / texel.a;
  let lightness = (max(max(rgb.r, rgb.g), rgb.b) + min(min(rgb.r, rgb.g), rgb.b)) * 0.5;
  let shown = hslToRgb(
    paint.x * 360.0,
    clamp(paint.y, 0.0, 1.0),
    clamp(lightness + paint.z, 0.0, 1.0),
  );

  return vec4f(shown * texel.a, texel.a);
}

// textureLoad reads 1 whole texel, so the pixels stay sharp with no sampler.
// The clamp keeps a scaled sprite in its own source rect.
@fragment
fn fragmentMain(corner: Corner) -> @location(0) vec4f {
  let inSource = clamp(
    vec2i(floor(corner.texel)),
    vec2i(0),
    vec2i(corner.source.zw) - 1,
  );
  let at = vec2i(corner.source.xy) + inSource;
  var texel: vec4f;

  if ((corner.flags & mapFlag) != 0u) {
    texel = textureLoad(mapTexels, at, 0);
  } else {
    texel = textureLoad(atlasTexels, at, 0);
  }

  let mode = (corner.flags >> modeShift) & modeBits;
  let row = i32(corner.flags >> rowShift);
  let maskAt = vec2i(corner.mask) + inSource;

  switch mode {
    case solidMode: {
      return solid(texel * corner.colour, corner.colour2);
    }
    case keysMode: {
      return keyed(texel, maskAt, row) * corner.colour;
    }
    case paintMode: {
      return painted(texel, maskAt, row) * corner.colour;
    }
    default: {
      return texel * corner.colour;
    }
  }
}
