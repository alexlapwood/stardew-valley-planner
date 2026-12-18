// The texels are premultiplied, so a clear texel adds no colour to the mean.

// The full-size texels that 1 output pixel covers on each axis. It is seldom a
// whole number, so a pixel can cover only a part of the texels at its edges.
@group(0) @binding(0) var<uniform> scale: vec2f;
@group(0) @binding(1) var fullSize: texture_2d<f32>;

// 1 triangle that is larger than the target covers it with no seam.
@vertex
fn vertexMain(@builtin(vertex_index) index: u32) -> @builtin(position) vec4f {
  let corner = vec2f(f32((index << 1u) & 2u), f32(index & 2u));

  return vec4f(corner * 2.0 - 1.0, 0.0, 1.0);
}

fn overlap(start: f32, end: f32, texel: u32) -> f32 {
  return min(end, f32(texel + 1u)) - max(start, f32(texel));
}

@fragment
fn fragmentMain(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
  let size = textureDimensions(fullSize);
  let start = floor(pixel.xy) * scale;
  let end = min(start + scale, vec2f(size));
  let first = vec2u(start);
  let last = min(vec2u(ceil(end)), size);
  var sum = vec4f(0.0);
  var total = 0.0;

  for (var y = first.y; y < last.y; y += 1u) {
    let height = overlap(start.y, end.y, y);

    for (var x = first.x; x < last.x; x += 1u) {
      let weight = overlap(start.x, end.x, x) * height;

      sum += textureLoad(fullSize, vec2u(x, y), 0) * weight;
      total += weight;
    }
  }

  return sum / total;
}
