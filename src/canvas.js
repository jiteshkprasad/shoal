import { COUNT, SPECIES, randomStream } from './forms.js';

export function drawMark(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 88, 64);
  ctx.fillStyle = '#ecead3';
  const rows = [
    [37, 8, 12],
    [20, 19, 19],
    [46, 20, 14],
    [7, 31, 17],
    [33, 32, 17],
    [58, 32, 11],
    [18, 44, 15],
    [44, 45, 10],
    [34, 55, 8],
  ];
  for (const [x, y, length] of rows) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.27);
    ctx.beginPath();
    ctx.moveTo(-length * 0.48, 0);
    ctx.quadraticCurveTo(length * 0.1, -length * 0.37, length * 0.7, 0);
    ctx.quadraticCurveTo(length * 0.15, length * 0.29, -length * 0.48, 0);
    ctx.lineTo(-length * 0.75, -length * 0.21);
    ctx.lineTo(-length * 0.7, length * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function drawThumbnails(forms) {
  document.querySelectorAll('[data-form] canvas').forEach((canvas, j) => {
    const { position, normalTone } = forms[j],
      spec = SPECIES[j];
    const yaw = j === 0 ? 0.16 : spec.yaw,
      pitch = j === 1 ? 0.95 : spec.pitch,
      cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    const dots = [];
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity;
    for (let i = 0; i < COUNT; i += 2) {
      const k = i * 3,
        n = i * 4,
        x = position[k],
        y = position[k + 1],
        z = position[k + 2];
      const sx = cy * x - sy * z,
        depth = sy * x + cy * z,
        dy = -cp * y + sp * depth;
      dots.push([
        sx,
        dy,
        depth + sp * y,
        0.48 + 0.43 * Math.max(0, normalTone[n + 1] * 0.8 + normalTone[n + 2] * 0.4),
      ]);
      left = Math.min(left, sx);
      right = Math.max(right, sx);
      top = Math.min(top, dy);
      bottom = Math.max(bottom, dy);
    }
    canvas.width = 190;
    canvas.height = 80;
    const ctx = canvas.getContext('2d'),
      s = Math.min(178 / (right - left), 71 / (bottom - top));
    dots.sort((a, b) => a[2] - b[2]);
    for (const [x, y, , light] of dots) {
      ctx.fillStyle = 'rgba(227,230,205,' + light * 0.7 + ')';
      ctx.fillRect(
        95 + (x - (left + right) / 2) * s,
        40 + (y - (top + bottom) / 2) * s,
        j === 2 ? 1.45 : 2.25,
        1.25,
      );
    }
  });
}

export function makeCanvasOcean(canvas, school) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const background = document.createElement('canvas'),
    bg = background.getContext('2d');
  let width = 0,
    height = 0,
    dpr = 1,
    paintScale = 1;
  const rand = randomStream(6192);
  const dust = Array.from({ length: 140 }, () => [rand(), rand(), rand()]);
  const buckets = Array.from({ length: 36 }, () => []);
  function resize(w, h, ratio) {
    width = w;
    height = h;
    dpr = ratio;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    background.width = canvas.width;
    background.height = canvas.height;
    bg.setTransform(ratio, 0, 0, ratio, 0, 0);
    const sea = bg.createRadialGradient(
      w * 0.66,
      -h * 0.17,
      0,
      w * 0.63,
      -h * 0.09,
      Math.max(w * 0.84, h * 1.2),
    );
    sea.addColorStop(0, '#79a39b');
    sea.addColorStop(0.32, '#356d73');
    sea.addColorStop(0.66, '#15434f');
    sea.addColorStop(1, '#061b28');
    bg.fillStyle = sea;
    bg.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) {
      const t = i / 17 - 0.5,
        half = 0.014 + 0.01 * Math.abs(Math.sin(i * 3.7));
      const shaft = bg.createLinearGradient(0, 0, 0, h * 0.95);
      shaft.addColorStop(0, 'rgba(176,202,181,.059)');
      shaft.addColorStop(1, 'rgba(91,143,141,0)');
      bg.fillStyle = shaft;
      bg.beginPath();
      bg.moveTo(w * (0.64 + t * 0.76), 0);
      bg.lineTo(w * (0.64 + t * 0.76 + half), 0);
      bg.lineTo(w * (0.6 + t * 2.9 + half * 4), h);
      bg.lineTo(w * (0.6 + t * 2.9), h);
      bg.fill();
    }
    paintScale = w;
  }
  function render(view) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(background, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { weights, time, swim, camera } = view,
      e = camera.matrixWorldInverse.elements,
      proj = camera.projectionMatrix.elements;
    for (const bucket of buckets) bucket.length = 0;
    const a = school.forms[0],
      b = school.forms[1],
      c = school.forms[2],
      traits = school.traits;
    const ox = width * (0.5 - 0.5 * proj[8]),
      oy = height * (0.5 + 0.5 * proj[9]),
      focal = height * 0.5 * proj[5];
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3,
        n = i * 4,
        phase = traits[n] * 6.28;
      let x = a.position[k] * weights[0] + b.position[k] * weights[1] + c.position[k] * weights[2];
      let y =
        a.position[k + 1] * weights[0] + b.position[k + 1] * weights[1] + c.position[k + 1] * weights[2];
      let z =
        a.position[k + 2] * weights[0] + b.position[k + 2] * weights[1] + c.position[k + 2] * weights[2];
      y +=
        weights[0] * Math.pow(Math.max(0, -x / 7), 2) * 0.65 * Math.sin(time * 1.08 + x * 0.43) +
        weights[1] * Math.pow(Math.abs(x) / 7, 1.6) * Math.sin(time * 0.99 - Math.abs(x) * 0.25);
      x += weights[2] * Math.max(0, -y / 4.6) * 0.4 * Math.sin(time * 0.88 + y * 0.74);
      x += (0.035 + swim * 1.45) * Math.sin(y * 1.24 + z * 0.72 + time * 0.48);
      z += (0.032 + swim * 1.35) * Math.sin(x * 0.51 - y * 0.86 + time * 0.43);
      for (const pulse of view.pulses) {
        const age = time - pulse.birth;
        if (age > 8 || age < 0) continue;
        const dx = x - pulse.point.x,
          dy = y - pulse.point.y,
          dz = z - pulse.point.z,
          dist = Math.hypot(dx, dy, dz) || 0.01;
        const t = Math.max(0, age - dist * 0.115),
          kick =
            ((1 - Math.exp(-t * 5.8)) *
              Math.exp(-t * 0.79 - dist * 0.137) *
              (3.2 + 3.4 * traits[n + 2])) /
            dist;
        x += dx * kick;
        y += dy * kick;
        z += dz * kick;
      }
      const vx = e[0] * x + e[4] * y + e[8] * z + e[12],
        vy = e[1] * x + e[5] * y + e[9] * z + e[13],
        vz = -(e[2] * x + e[6] * y + e[10] * z + e[14]);
      if (vz < 0.2) continue;
      const scale = focal / vz,
        px = ox + vx * scale,
        py = oy - vy * scale;
      if (px < 0 || py < 0 || px > width || py > height) continue;
      const ny =
        a.normalTone[n + 1] * weights[0] +
        b.normalTone[n + 1] * weights[1] +
        c.normalTone[n + 1] * weights[2];
      const nz =
        a.normalTone[n + 2] * weights[0] +
        b.normalTone[n + 2] * weights[1] +
        c.normalTone[n + 2] * weights[2];
      const tone =
        a.normalTone[n + 3] * weights[0] +
        b.normalTone[n + 3] * weights[1] +
        c.normalTone[n + 3] * weights[2];
      const light = Math.max(
        0.02,
        Math.min(
          0.98,
          0.12 +
            0.35 * tone +
            0.27 * Math.max(0, ny * 0.82 + nz * 0.52) +
            0.25 * traits[n + 1] +
            0.06 * Math.sin(time + phase),
        ),
      );
      const layer = vz > view.distance ? 0 : 1,
        bucket = buckets[layer * 18 + Math.floor(light * 17)];
      const len = scale * (0.1 + 0.055 * traits[n + 2]),
        angle = 0.08 * Math.sin(phase + time * 2) - 0.16 * ny + weights[2] * y * 0.12;
      bucket.push(px, py, len, angle);
    }
    for (let i = 0; i < buckets.length; i++) {
      const shade = (i % 18) / 17,
        jelly = weights[2],
        r = Math.round(31 + shade * (183 + 28 * jelly)),
        g = Math.round(70 + shade * (156 - 34 * jelly)),
        b = Math.round(81 + shade * (137 - 57 * jelly));
      ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
      ctx.beginPath();
      const buf = buckets[i];
      for (let j = 0; j < buf.length; j += 4) {
        const x = buf[j],
          y = buf[j + 1],
          l = buf[j + 2],
          a = buf[j + 3],
          h = Math.max(0.35, l * 0.135);
        ctx.moveTo(x + l, y + l * a);
        ctx.lineTo(x - l * 0.14, y - h);
        ctx.lineTo(x - l, y - l * a);
        ctx.lineTo(x - l * 0.14, y + h);
        ctx.closePath();
      }
      ctx.fill();
    }
    for (const [x, y, s] of dust) {
      ctx.fillStyle = 'rgba(188,212,203,' + (0.12 + s * 0.32) + ')';
      ctx.beginPath();
      ctx.arc(
        x * paintScale + Math.sin(time * 0.2 + s * 5) * 3,
        y * height + Math.cos(time * 0.16 + s) * 3,
        0.4 + s * 0.78,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    for (const pulse of view.pulses) {
      const age = time - pulse.birth;
      if (age < 0 || age > 2.6) continue;
      const p = pulse.point.clone().project(camera);
      ctx.strokeStyle = 'rgba(202,230,209,' + 0.52 * Math.exp(-age * 1.8) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(
        ((p.x + 1) * width) / 2,
        ((1 - p.y) * height) / 2,
        Math.max(0.5, ((age * 5.3 + 0.14) * focal) / view.distance),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }
  }
  return { render, resize, dispose() {} };
}
