import * as THREE from 'three';

const cache = new Map<string, THREE.CanvasTexture>();

function makeTexture(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const existing = cache.get(key);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

export function getGrassTexture(tintHex = '#52cf50'): THREE.CanvasTexture {
  return makeTexture(`grass_v2_${tintHex}`, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = tintHex;
    ctx.fillRect(0, 0, w, h);

    // Tile-seamless soft watercolor grass patches (drawn wrapped across edges!)
    for (let i = 0; i < 42; i++) {
      const x = (i * 127 + 31) % w;
      const y = (i * 193 + 57) % h;
      const r = 34 + (i % 40);
      const col = i % 2 === 0 ? 'rgba(134, 244, 96, 0.22)' : 'rgba(42, 158, 56, 0.16)';
      for (const ox of [-w, 0, w]) {
        for (const oy of [-h, 0, h]) {
          const grad = ctx.createRadialGradient(x + ox, y + oy, 2, x + ox, y + oy, r);
          grad.addColorStop(0, col);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Subtle tiny painterly grass wisps & wildflowers
    for (let i = 0; i < 140; i++) {
      const x = (i * 97 + 19) % w;
      const y = (i * 67 + 41) % h;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(162, 255, 118, 0.55)' : 'rgba(38, 138, 48, 0.38)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + ((i % 3) - 1) * 3, y - 8);
      ctx.stroke();
    }

    for (let i = 0; i < 18; i++) {
      const x = (i * 149 + 23) % w;
      const y = (i * 89 + 61) % h;
      ctx.fillStyle = i % 3 === 0 ? '#fff6a6' : i % 3 === 1 ? '#ffffff' : '#ffb8df';
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 3, 3);
}

export function getGrassRimTexture(tintHex = '#52cf50'): THREE.CanvasTexture {
  return makeTexture(`grass_rim_${tintHex}`, 256, 128, (ctx, w, h) => {
    // Warm sunlit cliff dirt underneath + scalloped lush green grass overhang on top!
    ctx.fillStyle = '#c49668';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#a87a52';
    ctx.fillRect(0, h * 0.68, w, h * 0.32);

    ctx.fillStyle = tintHex;
    ctx.fillRect(0, 0, w, h * 0.38);
    for (let x = 0; x <= w; x += 32) {
      ctx.beginPath();
      ctx.arc(x, h * 0.38, 18, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = '#7dff66';
    ctx.fillRect(0, 0, w, 10);
  }, 8, 1);
}

export function getCliffTexture(): THREE.CanvasTexture {
  return makeTexture('cliff_v2', 256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c89b6e');
    grad.addColorStop(0.55, '#ad8058');
    grad.addColorStop(1, '#8c6548');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      const x = (i * 61) % w;
      const y = (i * 89) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 232, 198, 0.22)' : 'rgba(92, 60, 38, 0.16)';
      ctx.fillRect(x, y, 30 + (i % 34), 16 + (i % 20));
    }
  }, 3, 2);
}

export function getSkyWaterTexture(): THREE.CanvasTexture {
  return makeTexture('skywater_v2', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#2ab6ff';
    ctx.fillRect(0, 0, w, h);
    // Seamless gentle sky-ocean caustic waves
    ctx.strokeStyle = 'rgba(210, 250, 255, 0.38)';
    ctx.lineWidth = 5;
    for (let row = 0; row < 8; row++) {
      const baseY = (row + 0.5) * (h / 8);
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const wy = baseY + Math.sin((x / w) * Math.PI * 4 + row * 1.3) * 10;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.beginPath();
      ctx.arc((i * 131) % w, (i * 97) % h, 4 + (i % 5), 0, Math.PI * 2);
      ctx.fill();
    }
  }, 6, 6);
}

export function getWaterfallTexture(): THREE.CanvasTexture {
  return makeTexture('waterfall', 128, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, 'rgba(130, 232, 255, 0.85)');
    grad.addColorStop(0.5, 'rgba(65, 200, 255, 0.92)');
    grad.addColorStop(1, 'rgba(130, 232, 255, 0.85)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = (i * 19) % w;
      const y = (i * 43) % h;
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.fillRect(x, y, 5 + (i % 6), 34 + (i % 48));
    }
  }, 1, 2);
}

export function getWatermelonTexture(): THREE.CanvasTexture {
  return makeTexture('watermelon', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5bd149';
    ctx.fillRect(0, 0, w, h);
    for (let sx = 0; sx < w; sx += 32) {
      ctx.fillStyle = '#1f7024';
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      for (let y = 0; y <= h; y += 16) {
        const j = Math.sin((y / h) * Math.PI * 8 + sx) * 5;
        ctx.lineTo(sx + 10 + j, y);
      }
      for (let y = h; y >= 0; y -= 16) {
        const j = Math.cos((y / h) * Math.PI * 8 + sx) * 4;
        ctx.lineTo(sx - 4 + j, y);
      }
      ctx.closePath();
      ctx.fill();
    }
  });
}

export function getPizzaTexture(): THREE.CanvasTexture {
  return makeTexture('pizza', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f8c33c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d4863b';
    ctx.fillRect(0, 0, w, 26);
    ctx.fillRect(0, h - 22, w, 22);
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = 'rgba(255, 232, 118, 0.55)';
      ctx.beginPath();
      ctx.arc((i * 59) % w, 30 + ((i * 71) % (h - 60)), 14 + (i % 10), 0, Math.PI * 2);
      ctx.fill();
    }
    const peps = [
      [48, 72], [120, 62], [198, 78],
      [76, 138], [156, 132], [218, 152],
      [54, 198], [134, 194], [196, 204],
    ];
    for (const [x, y] of peps) {
      ctx.fillStyle = '#b9261d';
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#db4332';
      ctx.beginPath();
      ctx.arc(x - 3, y - 3, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9c7a';
      ctx.beginPath();
      ctx.arc(x - 6, y - 5, 3, 0, Math.PI * 2);
      ctx.arc(x + 5, y + 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#389e3c';
    for (let i = 0; i < 16; i++) {
      ctx.fillRect((i * 67 + 20) % (w - 20), 34 + ((i * 43) % (h - 70)), 7, 4);
    }
  });
}

export function getCakeTexture(): THREE.CanvasTexture {
  return makeTexture('cake', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ffe7a3';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff6b9d';
    ctx.fillRect(0, 96, w, 24);
    ctx.fillRect(0, 178, w, 24);
    ctx.fillStyle = '#fff5f8';
    ctx.fillRect(0, 0, w, 58);
    for (let x = 0; x < w; x += 28) {
      ctx.beginPath();
      ctx.arc(x + 14, 58 + (x % 3) * 8, 15, 0, Math.PI * 2);
      ctx.fill();
    }
    const colors = ['#ff2e88', '#33c9ff', '#ffe03d', '#5be84c'];
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect((i * 37) % w, (i * 19) % 52, 8, 4);
    }
  });
}

export function getCandleStripeTexture(): THREE.CanvasTexture {
  return makeTexture('candle_stripe', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#fff5fa';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff6ea8';
    for (let y = -h; y < h * 2; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y + 36);
      ctx.lineTo(w, y + 48);
      ctx.lineTo(0, y + 12);
      ctx.closePath();
      ctx.fill();
    }
  });
}

export function getStrawberryTexture(): THREE.CanvasTexture {
  return makeTexture('strabby', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#ee2b42';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffe57f';
    for (let y = 12; y < h; y += 20) {
      for (let x = (y % 40 === 12 ? 10 : 20); x < w; x += 22) {
        ctx.beginPath();
        ctx.ellipse(x, y, 2.2, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

export function getSushiSideTexture(): THREE.CanvasTexture {
  return makeTexture('sushi_nori', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1b3626';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#254a34';
    for (let i = 0; i < 40; i++) {
      ctx.fillRect((i * 23) % w, (i * 37) % h, 10, 4);
    }
    ctx.fillStyle = '#f8f9f5';
    ctx.fillRect(0, 0, w, 12);
    ctx.fillRect(0, h - 12, w, 12);
  });
}

export function getSushiCapTexture(): THREE.CanvasTexture {
  return makeTexture('sushi_cap', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1d3b29';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fbfbf8';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff724c';
    ctx.beginPath();
    ctx.arc(w / 2 - 10, h / 2 - 4, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#73d64b';
    ctx.beginPath();
    ctx.arc(w / 2 + 12, h / 2 + 6, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe05c';
    ctx.beginPath();
    ctx.arc(w / 2 + 6, h / 2 - 12, 11, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function getCinnamonTexture(): THREE.CanvasTexture {
  return makeTexture('cinnamon', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#c47533';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#6e3713';
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let t = 0; t < 24; t += 0.25) {
      const r = t * 2.3;
      const x = w / 2 + Math.cos(t) * r;
      const y = h / 2 + Math.sin(t) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.72)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = 8; x < w; x += 24) {
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + 12, h / 2, x - 6, h);
    }
    ctx.stroke();
  });
}
