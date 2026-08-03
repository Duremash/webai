const Avatar = (() => {
  const GRID = 30;
  let cellSize = 300 / GRID;
  let canvas, ctx;
  let pixels = new Array(GRID * GRID).fill(null); // null = transparent
  let tool = 'pencil';
  let color = '#0ea5c9';
  let undoStack = [];
  let redoStack = [];
  let isDrawing = false;

  function snapshot() {
    return pixels.slice();
  }
  function pushUndo() {
    undoStack.push(snapshot());
    if (undoStack.length > 50) undoStack.shift();
    redoStack = [];
  }

  function coordsFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const x = Math.floor(((clientX - rect.left) / rect.width) * GRID);
    const y = Math.floor(((clientY - rect.top) / rect.height) * GRID);
    return { x, y };
  }

  function setPixel(x, y, value) {
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) return;
    pixels[y * GRID + x] = value;
  }

  function floodFill(x, y, targetColor, fillColor) {
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) return;
    if (targetColor === fillColor) return;
    const stack = [[x, y]];
    while (stack.length) {
      const [cx, cy] = stack.pop();
      if (cx < 0 || cy < 0 || cx >= GRID || cy >= GRID) continue;
      const idx = cy * GRID + cx;
      if (pixels[idx] !== targetColor) continue;
      pixels[idx] = fillColor;
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // checkerboard background for transparency
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const val = pixels[y * GRID + x];
        if (val) {
          ctx.fillStyle = val;
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#f1f4f7' : '#e4e9ee';
        }
        ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
      }
    }
  }

  function handlePointer(e, isStart) {
    e.preventDefault();
    const { x, y } = coordsFromEvent(e);
    if (isStart) pushUndo();
    if (tool === 'pencil') setPixel(x, y, color);
    else if (tool === 'eraser') setPixel(x, y, null);
    else if (tool === 'fill' && isStart) {
      const target = pixels[y * GRID + x];
      floodFill(x, y, target, color);
    }
    draw();
  }

  function toDataURL() {
    // Export at native 30x30 resolution for compact storage.
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = GRID;
    exportCanvas.height = GRID;
    const ectx = exportCanvas.getContext('2d');
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const val = pixels[y * GRID + x];
        if (val) {
          ectx.fillStyle = val;
          ectx.fillRect(x, y, 1, 1);
        }
      }
    }
    return exportCanvas.toDataURL('image/png');
  }

  function loadFromDataURL(dataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const tmp = document.createElement('canvas');
        tmp.width = GRID; tmp.height = GRID;
        const tctx = tmp.getContext('2d');
        tctx.drawImage(img, 0, 0, GRID, GRID);
        const data = tctx.getImageData(0, 0, GRID, GRID).data;
        pixels = new Array(GRID * GRID).fill(null);
        for (let i = 0; i < GRID * GRID; i++) {
          const a = data[i * 4 + 3];
          if (a > 10) {
            const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
            pixels[i] = `rgb(${r},${g},${b})`;
          }
        }
        draw();
        resolve();
      };
      img.src = dataUrl;
    });
  }

  function init() {
    canvas = document.getElementById('pixelCanvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    cellSize = canvas.width / GRID;
    draw();

    canvas.addEventListener('mousedown', (e) => { isDrawing = true; handlePointer(e, true); });
    canvas.addEventListener('mousemove', (e) => { if (isDrawing) handlePointer(e, false); });
    window.addEventListener('mouseup', () => { isDrawing = false; });
    canvas.addEventListener('touchstart', (e) => { isDrawing = true; handlePointer(e, true); });
    canvas.addEventListener('touchmove', (e) => { if (isDrawing) handlePointer(e, false); });
    window.addEventListener('touchend', () => { isDrawing = false; });

    document.querySelectorAll('.pixel-tool-btn[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.pixel-tool-btn[data-tool]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        tool = btn.dataset.tool;
      });
    });
    document.getElementById('pixelColor').addEventListener('input', (e) => { color = e.target.value; });
    document.getElementById('clearCanvasBtn').addEventListener('click', () => {
      pushUndo();
      pixels = new Array(GRID * GRID).fill(null);
      draw();
    });
    document.getElementById('undoBtn').addEventListener('click', () => {
      if (!undoStack.length) return;
      redoStack.push(snapshot());
      pixels = undoStack.pop();
      draw();
    });
    document.getElementById('redoBtn').addEventListener('click', () => {
      if (!redoStack.length) return;
      undoStack.push(snapshot());
      pixels = redoStack.pop();
      draw();
    });
  }

  // ---- Rendering helpers used app-wide for showing a user's avatar ----
  function renderInto(el, avatarType, avatarData, fallbackLetter) {
    el.innerHTML = '';
    if (avatarType && avatarType !== 'default' && avatarData) {
      const img = document.createElement('img');
      img.src = avatarData;
      img.alt = '';
      el.appendChild(img);
    } else {
      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'center';
      el.style.color = 'var(--accent-strong)';
      el.style.fontWeight = '700';
      el.style.fontSize = '13px';
      el.textContent = (fallbackLetter || '?').toUpperCase();
    }
  }

  return { init, toDataURL, loadFromDataURL, renderInto };
})();
