const canvasElement = document.getElementById('paintCanvas');
const saveButton = document.getElementById('saveBtn');
const clearButton = document.getElementById('clearBtn');
const thicknessDown = document.getElementById('thicknessDown');
const thicknessUp = document.getElementById('thicknessUp');
const thicknessValue = document.getElementById('thicknessValue');
const toolButtons = [...document.querySelectorAll('[data-tool]')];
const menuToggle = document.getElementById('menuToggle');
const drawerScrim = document.getElementById('drawerScrim');
const optionsPanel = document.getElementById('optionsPanel');
const colorTrigger = document.getElementById('colorTrigger');
const colorSwatchPreview = document.getElementById('colorSwatchPreview');
const colorPopover = document.getElementById('colorPopover');
const iroMount = document.getElementById('iroMount');
const swatchRow = document.getElementById('swatchRow');
const hexInput = document.getElementById('hexInput');
const colorTriggerMobile = document.getElementById('colorTriggerMobile');
const undoButtons = [document.getElementById('undoBtnDesktop'), document.getElementById('undoBtnMobile')].filter(Boolean);
const redoButtons = [document.getElementById('redoBtnDesktop'), document.getElementById('redoBtnMobile')].filter(Boolean);
const eraserButton = document.getElementById('eraserBtn');
const eraserMenu = document.getElementById('eraserMenu');
const eraserSizeInput = document.getElementById('eraserSize');
const eraserSizeValue = document.getElementById('eraserSizeValue');
const objectEraserToggle = document.getElementById('objectEraser');
const eraserCursor = document.getElementById('eraserCursor');
const themesBtn = document.getElementById('themesBtn');
const themesBtnDesktop = document.getElementById('themesBtnDesktop');
const themesMenu = document.getElementById('themesMenu');
const themeOptionButtons = [...document.querySelectorAll('.theme-option')];
const exportGridToggle = document.getElementById('exportGrid');
const exportThemeToggle = document.getElementById('exportTheme');

const PRESET_COLORS = ['#171717', '#ffffff', '#e03e3e', '#e3a004', '#2f9e44', '#1971c2'];
const MAX_RECENT = 5;
let recentColors = [];
let ink = hexToRgba(colorTrigger ? hexInput.value : '#171717');
let suppressInkApply = false;

function hexToRgba(hex) {
    const match = /^#?([0-9a-f]{3,8})$/i.exec(hex.trim());
    if (!match) return null;
    let digits = match[1];
    if (digits.length === 3) digits = digits.split('').map((c) => c + c).join('');
    if (digits.length !== 6 && digits.length !== 8) return null;
    const value = parseInt(digits, 16);
    if (digits.length === 6) {
        const rgb = parseInt(digits, 16);
        return `rgba(${(rgb >>> 16) & 0xff}, ${(rgb >>> 8) & 0xff}, ${rgb & 0xff}, 1)`;
    }
    return `rgba(${(value >>> 24) & 0xff}, ${(value >>> 16) & 0xff}, ${(value >>> 8) & 0xff}, ${(value & 0xff) / 255})`;
}
let strokeWidth = 2;

function setDrawerOpen(open) {
    document.body.classList.toggle('drawer-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close drawing options' : 'Open drawing options');
    if (!open) {
        closeEraserMenu();
        setThemesMenuOpen(false);
    }
}

menuToggle.addEventListener('click', () => {
    setDrawerOpen(menuToggle.getAttribute('aria-expanded') !== 'true');
});
drawerScrim.addEventListener('click', () => setDrawerOpen(false));
optionsPanel.addEventListener('click', (event) => {
    if (event.target.closest('[data-tool]')) setDrawerOpen(false);
});
window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setDrawerOpen(false);
});

function applyInk(rgbaString, { commit = false } = {}) {
    ink = rgbaString;
    colorSwatchPreview.style.setProperty('background-color', rgbaString);
    document.documentElement.style.setProperty('--ink-color', rgbaString);
    if (commit) rememberColor(rgbaString);
    const targets = selectedObjects();
    targets.forEach((object) => {
        if (object instanceof fabric.FabricText) {
            object.set('fill', rgbaString);
        } else {
            object.set('stroke', rgbaString);
            // arrows are filled paths: their body must follow the ink too
            if (object instanceof fabric.Path && object.fill) object.set('fill', rgbaString);
        }
    });
    canvas.requestRenderAll();
    markActiveSwatch(rgbaString);
    if (targets.length) scheduleHistory();
}

// Change the brush color without repainting the current selection. Used when
// a theme temporarily swaps the ink (e.g. chalk white on the blackboard).
function setInkWithoutApplying(rgbaString) {
    suppressInkApply = true;
    try {
        iroPicker.color.set(rgbaString);
        hexInput.value = iroPicker.color.hex8String;
    } finally {
        suppressInkApply = false;
    }
    ink = rgbaString;
    colorSwatchPreview.style.setProperty('background-color', rgbaString);
    document.documentElement.style.setProperty('--ink-color', rgbaString);
    markActiveSwatch(rgbaString);
    canvas.requestRenderAll();
}

function rgbaMatches(candidate, rgbaString) {
    return candidate.replace(/\s/g, '') === rgbaString.replace(/\s/g, '');
}

function markActiveSwatch(rgbaString) {
    swatchRow.querySelectorAll('.swatch').forEach((swatch) => {
        swatch.classList.toggle('active', rgbaMatches(swatch.dataset.rgba || '', rgbaString));
    });
}

function rememberColor(rgbaString) {
    if (/rgba\(\d+, \d+, \d+, 0(?:\.0+)?\)$/i.test(rgbaString)) return; // ignore fully transparent
    recentColors = recentColors.filter((color) => !rgbaMatches(color, rgbaString));
    recentColors.unshift(rgbaString);
    recentColors = recentColors.slice(0, MAX_RECENT);
    renderSwatches();
}

function makeSwatch(rgbaString, title) {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.className = 'swatch';
    swatch.title = title;
    swatch.dataset.rgba = rgbaString;
    swatch.setAttribute('aria-label', title);
    // inner layer paints the ink over the CSS checkerboard so transparency is visible
    const fill = document.createElement('span');
    fill.style.display = 'block';
    fill.style.width = '100%';
    fill.style.height = '100%';
    fill.style.borderRadius = 'inherit';
    fill.style.backgroundColor = rgbaString;
    swatch.appendChild(fill);
    return swatch;
}

function addSwatch(rgbaString, title) {
    const swatch = makeSwatch(rgbaString, title);
    swatch.addEventListener('click', () => {
        iroPicker.color.set(rgbaString);
        const resolved = iroPicker.color.rgbaString;
        hexInput.value = iroPicker.color.hex8String;
        applyInk(resolved, { commit: true });
    });
    swatchRow.appendChild(swatch);
}

function renderSwatches() {
    swatchRow.textContent = '';
    [...PRESET_COLORS, ...recentColors].forEach((hex) => addSwatch(hex, `Use ${hex}`));
    markActiveSwatch(ink);
}

const iroPicker = new iro.ColorPicker(iroMount, {
    width: 210,
    color: '#171717',
    borderWidth: 0,
    padding: 0,
    layout: [
        { component: iro.ui.Wheel, options: { wheelLightness: 1, wheelAngle: 270, wheelDirection: 'anticlockwise' } },
        { component: iro.ui.Slider, options: { sliderType: 'value' } },
        { component: iro.ui.Slider, options: { sliderType: 'alpha' } }
    ]
});
window.iroPicker = iroPicker; // expose for console debugging

iroPicker.on('color:change', (color) => {
    hexInput.value = color.hex8String;
    if (suppressInkApply) return;
    applyInk(color.rgbaString);
});

hexInput.addEventListener('change', () => {
    const rgba = hexToRgba(hexInput.value);
    if (rgba) {
        iroPicker.color.set(hexInput.value);
        applyInk(rgba, { commit: true });
    } else {
        hexInput.value = iroPicker.color.hex8String;
    }
});

function setColorPopoverOpen(open) {
    colorPopover.hidden = !open;
    colorTrigger.setAttribute('aria-expanded', String(open));
    if (open) {
        markActiveSwatch(ink);
        setThemesMenuOpen(false);
    }
}

colorTrigger.addEventListener('click', (event) => {
    event.stopPropagation();
    setColorPopoverOpen(colorPopover.hidden);
});

if (colorTriggerMobile) {
    colorTriggerMobile.addEventListener('click', (event) => {
        event.stopPropagation();
        setColorPopoverOpen(colorPopover.hidden);
    });
}

colorPopover.addEventListener('click', (event) => event.stopPropagation());
colorPopover.addEventListener('pointerdown', (event) => event.stopPropagation());
colorPopover.addEventListener('mousedown', (event) => event.stopPropagation());
colorPopover.addEventListener('touchstart', (event) => event.stopPropagation(), { passive: true });

document.addEventListener('pointerdown', (event) => {
    const onTrigger = event.target === colorTrigger || (colorTriggerMobile && colorTriggerMobile.contains(event.target));
    if (!colorPopover.hidden && !colorPopover.contains(event.target) && !onTrigger) {
        setColorPopoverOpen(false);
    }
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !colorPopover.hidden) {
        setColorPopoverOpen(false);
        colorTrigger.focus();
    }
});

const canvas = new fabric.Canvas(canvasElement, {
    backgroundColor: '#ffffff',
    preserveObjectStacking: true,
    selection: true,
    selectionColor: 'rgba(227, 160, 4, 0.28)',
    selectionBorderColor: '#e3a004',
    stopContextMenu: true
});

let activeTool = 'select';
let activeShape = null;
let dragStart = null;
let freehandPoints = [];
let eraserStroke = null;

/* History + eraser settings */
const HISTORY_LIMIT = 50;
let historyStates = [];
let historyIndex = -1;
let historyTimer = null;
let historySuspended = false;
let historyBusy = false;
let eraserSize = eraserSizeInput ? Number(eraserSizeInput.value) : 24;
let objectEraserEnabled = false;

/* ------------------------------------------------------------------
   Infinite canvas: zoom + pan, with a coordinate grid that is drawn in
   scene space so it moves, stretches and scales with everything else.
   ------------------------------------------------------------------ */
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 12;
const GRID_SIZE = 50;        // scene units between minor grid lines
const GRID_MAJOR = 5;        // every 5th line is a major line
let isPanning = false;
let panStart = null;
let spaceHeld = false;

function clampZoom(value) {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
}

function gridPalette({ faint = false, light = false } = {}) {
    if (faint) {
        return light ? {
            minor: 'rgba(255, 255, 255, 0.06)',
            major: 'rgba(255, 255, 255, 0.13)',
            strong: 'rgba(255, 255, 255, 0.20)',
            axis: 'rgba(255, 206, 102, 0.42)',
            label: 'rgba(255, 255, 255, 0.46)'
        } : {
            minor: 'rgba(0, 0, 0, 0.045)',
            major: 'rgba(0, 0, 0, 0.10)',
            strong: 'rgba(0, 0, 0, 0.16)',
            axis: 'rgba(197, 138, 0, 0.38)',
            label: 'rgba(0, 0, 0, 0.34)'
        };
    }
    return light ? {
        minor: 'rgba(255, 255, 255, 0.10)',
        major: 'rgba(255, 255, 255, 0.20)',
        strong: 'rgba(255, 255, 255, 0.28)',
        axis: 'rgba(255, 209, 102, 0.65)',
        label: 'rgba(255, 255, 255, 0.62)'
    } : {
        minor: 'rgba(0, 0, 0, 0.08)',
        major: 'rgba(0, 0, 0, 0.18)',
        strong: 'rgba(0, 0, 0, 0.28)',
        axis: 'rgba(197, 138, 0, 0.55)',
        label: 'rgba(0, 0, 0, 0.55)'
    };
}

function renderGrid(ctx, options = {}) {
    const palette = gridPalette(options);
    const vpt = canvas.viewportTransform;
    const zoom = vpt[0] || 1;
    const width = canvas.width;
    const height = canvas.height;

    // visible scene bounds (the canvas is infinite, so only draw in view)
    const topLeft = fabric.util.transformPoint({ x: 0, y: 0 }, fabric.util.invertTransform(vpt));
    const bottomRight = fabric.util.transformPoint({ x: width, y: height }, fabric.util.invertTransform(vpt));

    // three tiers: minor 50, major 250, labels 250
    const minorStep = GRID_SIZE;
    const majorStep = GRID_SIZE * GRID_MAJOR;
    const showMinor = zoom * GRID_SIZE >= 8;

    ctx.save();
    ctx.lineWidth = 1 / zoom; // stay 1 screen pixel at any zoom

    const drawLines = (step, color) => {
        const startX = Math.floor(topLeft.x / step) * step;
        const startY = Math.floor(topLeft.y / step) * step;
        ctx.beginPath();
        for (let x = startX; x <= bottomRight.x; x += step) {
            ctx.moveTo(x, topLeft.y);
            ctx.lineTo(x, bottomRight.y);
        }
        for (let y = startY; y <= bottomRight.y; y += step) {
            ctx.moveTo(topLeft.x, y);
            ctx.lineTo(bottomRight.x, y);
        }
        ctx.strokeStyle = color;
        ctx.stroke();
    };

    if (showMinor) drawLines(minorStep, palette.minor);
    drawLines(majorStep, palette.major);
    drawLines(majorStep * GRID_MAJOR, palette.strong);

    // axes through the scene origin
    ctx.beginPath();
    ctx.moveTo(topLeft.x, 0);
    ctx.lineTo(bottomRight.x, 0);
    ctx.moveTo(0, topLeft.y);
    ctx.lineTo(0, bottomRight.y);
    ctx.strokeStyle = palette.axis;
    ctx.stroke();

    // ruler labels every major interval; thin them out when zoomed far out
    let labelStep = majorStep;
    while (zoom * labelStep < 46) labelStep *= GRID_MAJOR;
    {
        ctx.fillStyle = palette.label;
        ctx.font = `${11 / zoom}px -apple-system, Segoe UI, Roboto, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const startX = Math.floor(topLeft.x / labelStep) * labelStep;
        const startY = Math.floor(topLeft.y / labelStep) * labelStep;
        const axisY = Math.min(Math.max(0, topLeft.y), bottomRight.y);
        const axisX = Math.min(Math.max(0, topLeft.x), bottomRight.x);
        for (let x = startX; x <= bottomRight.x; x += labelStep) {
            if (x === 0) continue;
            ctx.fillText(String(x), x + 3 / zoom, axisY + 4 / zoom);
        }
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let y = startY; y <= bottomRight.y; y += labelStep) {
            if (y === 0) continue;
            ctx.fillText(String(y), axisX - 4 / zoom, y + 3 / zoom);
        }
    }

    ctx.restore();
}

/* ------------------------------------------------------------------
   Canvas themes. Each theme paints its material into the background
   layer, so the drawing objects stay untouched and the toolbar keeps
   its own dark styling.
   ------------------------------------------------------------------ */
const CHALK_INK = 'rgba(247, 245, 236, 1)';
let activeThemeId = 'whiteboard';
let blackboardPreviousInk = null;
let exportRenderMode = null; // { grid, theme } while an export is being rendered
let themeTextureCache = { id: null, width: 0, height: 0, dpr: 0, canvas: null };

function themeRandom(seedText) {
    let state = 2166136261;
    for (let index = 0; index < seedText.length; index++) {
        state ^= seedText.charCodeAt(index);
        state = Math.imul(state, 16777619);
    }
    return function random() {
        state += 0x6d2b79f5;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), 1 | value);
        value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

function drawWhiteboard(ctx, width, height) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
}

function drawBlackboard(ctx, width, height, random) {
    const base = ctx.createLinearGradient(0, 0, width, height);
    base.addColorStop(0, '#2b4d3c');
    base.addColorStop(0.55, '#214434');
    base.addColorStop(1, '#17352a');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);

    // soft chalk clouds left by an eraser
    for (let index = 0; index < 26; index++) {
        const x = random() * width;
        const y = random() * height;
        const radius = 40 + random() * Math.max(width, height) * 0.14;
        const cloud = ctx.createRadialGradient(x, y, 0, x, y, radius);
        cloud.addColorStop(0, `rgba(235, 242, 232, ${0.02 + random() * 0.035})`);
        cloud.addColorStop(0.6, `rgba(235, 242, 232, ${0.008 + random() * 0.016})`);
        cloud.addColorStop(1, 'rgba(235, 242, 232, 0)');
        ctx.fillStyle = cloud;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
    }

    // broad wiped arcs
    for (let index = 0; index < 5; index++) {
        const x = random() * width;
        const y = random() * height;
        const radius = 80 + random() * 220;
        ctx.save();
        ctx.globalAlpha = 0.03 + random() * 0.03;
        ctx.lineWidth = 10 + random() * 26;
        ctx.strokeStyle = '#eef4ea';
        ctx.beginPath();
        ctx.arc(x, y, radius, random() * Math.PI, random() * Math.PI + 0.7 + random());
        ctx.stroke();
        ctx.restore();
    }

    // chalk dust
    for (let index = 0; index < 900; index++) {
        const x = random() * width;
        const y = random() * height;
        ctx.fillStyle = `rgba(240, 246, 238, ${0.015 + random() * 0.05})`;
        ctx.fillRect(x, y, 1 + random() * 1.4, 1 + random() * 1.4);
    }

    const vignette = ctx.createRadialGradient(width * 0.5, height * 0.42, Math.min(width, height) * 0.2,
        width * 0.5, height * 0.5, Math.max(width, height) * 0.72);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
}

function drawWoodboard(ctx, width, height, random) {
    const base = ctx.createLinearGradient(0, 0, 0, height);
    base.addColorStop(0, '#3c2416');
    base.addColorStop(0.5, '#2f1b10');
    base.addColorStop(1, '#24130a');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);

    const plankHeight = Math.max(58, Math.min(96, height / 10));
    const plankColors = ['#4f2e1b', '#5a3520', '#452616', '#613a23', '#3e2214'];
    const rows = Math.ceil(height / plankHeight) + 1;

    for (let row = -1; row < rows; row++) {
        const y = row * plankHeight;
        ctx.fillStyle = plankColors[Math.floor(random() * plankColors.length)];
        ctx.fillRect(0, y, width, plankHeight);

        const sheen = ctx.createLinearGradient(0, y, 0, y + plankHeight);
        sheen.addColorStop(0, 'rgba(255, 198, 140, 0.14)');
        sheen.addColorStop(0.12, 'rgba(255, 198, 140, 0.03)');
        sheen.addColorStop(0.72, 'rgba(0, 0, 0, 0.05)');
        sheen.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
        ctx.fillStyle = sheen;
        ctx.fillRect(0, y, width, plankHeight);

        // butt joint between boards
        if (random() < 0.75) {
            const jointX = random() * width;
            ctx.fillStyle = 'rgba(14, 8, 4, 0.55)';
            ctx.fillRect(jointX, y + 2, 2, plankHeight - 4);
            ctx.fillStyle = 'rgba(150, 95, 55, 0.10)';
            ctx.fillRect(jointX + 2, y + 3, 1, plankHeight - 6);
        }

        // long wavy grain lines
        const grainLines = 16 + Math.floor(random() * 14);
        for (let line = 0; line < grainLines; line++) {
            const grainY = y + 6 + random() * (plankHeight - 12);
            const amplitude = 0.8 + random() * 2.6;
            const frequency = 0.004 + random() * 0.012;
            const phase = random() * Math.PI * 2;
            ctx.beginPath();
            for (let x = -24; x <= width + 24; x += 10) {
                const grainOffset = Math.sin(x * frequency + phase) * amplitude
                    + Math.sin(x * frequency * 2.3 + phase * 1.7) * 0.55;
                if (x === -24) ctx.moveTo(x, grainY + grainOffset);
                else ctx.lineTo(x, grainY + grainOffset);
            }
            ctx.strokeStyle = random() < 0.6
                ? `rgba(20, 11, 5, ${0.05 + random() * 0.12})`
                : `rgba(176, 118, 70, ${0.03 + random() * 0.08})`;
            ctx.lineWidth = 0.6 + random() * 1.3;
            ctx.stroke();
        }

        // occasional knot
        if (random() < 0.38) {
            const knotX = random() * width;
            const knotY = y + plankHeight * (0.3 + random() * 0.4);
            const knotRadius = 4 + random() * 10;
            for (let ring = 0; ring < 4; ring++) {
                ctx.beginPath();
                ctx.ellipse(knotX, knotY, knotRadius + ring * 3, knotRadius * 0.42 + ring * 1.3, 0, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(18, 10, 5, ${0.12 - ring * 0.02})`;
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        }

        // dark seam and top highlight between planks
        ctx.fillStyle = 'rgba(12, 7, 4, 0.88)';
        ctx.fillRect(0, y, width, 2);
        ctx.fillStyle = 'rgba(163, 105, 60, 0.16)';
        ctx.fillRect(0, y + 2, width, 1);
    }

    const vignette = ctx.createRadialGradient(width * 0.5, height * 0.45, Math.min(width, height) * 0.2,
        width * 0.5, height * 0.5, Math.max(width, height) * 0.75);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
}

function drawGrass(ctx, width, height, random) {
    const base = ctx.createLinearGradient(0, 0, 0, height);
    base.addColorStop(0, '#3a7a2b');
    base.addColorStop(0.5, '#347026');
    base.addColorStop(1, '#2b611f');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);

    // soft mottling under the blades
    for (let index = 0; index < 60; index++) {
        const x = random() * width;
        const y = random() * height;
        const radius = 40 + random() * 150;
        const patch = ctx.createRadialGradient(x, y, 0, x, y, radius);
        patch.addColorStop(0, `rgba(126, 184, 76, ${0.03 + random() * 0.05})`);
        patch.addColorStop(1, 'rgba(126, 184, 76, 0)');
        ctx.fillStyle = patch;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
    }

    // dense short turf blades
    const bladeColors = ['#2c6520', '#38752a', '#468833', '#559b3d', '#27601d', '#68aa47', '#3f7f2f'];
    const bladeCount = Math.min(32000, Math.round((width * height) / 85));
    for (let index = 0; index < bladeCount; index++) {
        const x = random() * width;
        const y = random() * height;
        const length = 2 + random() * 5;
        const lean = (random() - 0.5) * 5;
        ctx.strokeStyle = bladeColors[Math.floor(random() * bladeColors.length)];
        ctx.globalAlpha = 0.28 + random() * 0.5;
        ctx.lineWidth = 0.6 + random() * 0.7;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + lean * 0.35, y - length * 0.6, x + lean, y - length);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // fine clippings and shade
    for (let index = 0; index < 1200; index++) {
        const x = random() * width;
        const y = random() * height;
        ctx.fillStyle = `rgba(20, 48, 14, ${0.02 + random() * 0.05})`;
        ctx.fillRect(x, y, 1 + random() * 1.5, 1 + random());
    }

    const vignette = ctx.createRadialGradient(width * 0.5, height * 0.45, Math.min(width, height) * 0.2,
        width * 0.5, height * 0.5, Math.max(width, height) * 0.75);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
}

function drawCuttingMat(ctx, width, height, random) {
    const base = ctx.createLinearGradient(0, 0, width, height);
    base.addColorStop(0, '#123a57');
    base.addColorStop(0.5, '#174562');
    base.addColorStop(1, '#0e2f49');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);

    // subtle non-slip texture
    for (let index = 0; index < 1400; index++) {
        const x = random() * width;
        const y = random() * height;
        ctx.fillStyle = `rgba(220, 245, 255, ${0.008 + random() * 0.022})`;
        ctx.fillRect(x, y, 1 + random(), 1 + random());
    }

    const margin = 22;
    const step = 40;
    const majorEvery = 5;
    ctx.save();
    ctx.beginPath();
    ctx.rect(margin, margin, width - margin * 2, height - margin * 2);
    ctx.clip();

    // printed grid
    for (let x = margin; x <= width - margin + 0.1; x += step) {
        const index = Math.round((x - margin) / step);
        const major = index % majorEvery === 0;
        ctx.strokeStyle = major ? 'rgba(205, 244, 255, 0.34)' : 'rgba(150, 220, 255, 0.16)';
        ctx.lineWidth = major ? 1.25 : 0.8;
        ctx.beginPath();
        ctx.moveTo(x, margin);
        ctx.lineTo(x, height - margin);
        ctx.stroke();
    }
    for (let y = margin; y <= height - margin + 0.1; y += step) {
        const index = Math.round((y - margin) / step);
        const major = index % majorEvery === 0;
        ctx.strokeStyle = major ? 'rgba(205, 244, 255, 0.34)' : 'rgba(150, 220, 255, 0.16)';
        ctx.lineWidth = major ? 1.25 : 0.8;
        ctx.beginPath();
        ctx.moveTo(margin, y);
        ctx.lineTo(width - margin, y);
        ctx.stroke();
    }
    ctx.restore();

    // ruler numbers along the top and left
    ctx.fillStyle = 'rgba(205, 244, 255, 0.68)';
    ctx.font = '10px -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    for (let x = margin; x <= width - margin + 0.1; x += step) {
        const index = Math.round((x - margin) / step);
        if (index % majorEvery !== 0) continue;
        ctx.fillText(String(index), x + 2, margin - 7);
    }
    for (let y = margin; y <= height - margin + 0.1; y += step) {
        const index = Math.round((y - margin) / step);
        if (index % majorEvery !== 0) continue;
        ctx.save();
        ctx.translate(margin - 7, y + 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'right';
        ctx.fillText(String(index), 0, 0);
        ctx.restore();
    }

    // angle guides from the bottom-left corner
    const originX = margin + step * 2;
    const originY = height - margin - step * 2;
    [30, 45, 60].forEach((angle) => {
        const radians = angle * Math.PI / 180;
        const length = Math.min(width, height) * 0.55;
        const endX = originX + Math.cos(radians) * length;
        const endY = originY - Math.sin(radians) * length;
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(205, 244, 255, 0.26)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = 'rgba(205, 244, 255, 0.58)';
        ctx.font = '10px -apple-system, Segoe UI, Roboto, sans-serif';
        ctx.fillText(`${angle}\u00b0`, endX - 14, endY - 4);
    });

    // crisp outer border and corner marks
    ctx.strokeStyle = 'rgba(205, 244, 255, 0.26)';
    ctx.lineWidth = 2;
    ctx.strokeRect(margin / 2, margin / 2, width - margin, height - margin);
    ctx.strokeStyle = 'rgba(205, 244, 255, 0.45)';
    ctx.lineWidth = 1.5;
    const corner = 16;
    [[margin, margin, 1, 1], [width - margin, margin, -1, 1],
    [margin, height - margin, 1, -1], [width - margin, height - margin, -1, -1]]
        .forEach(([x, y, sx, sy]) => {
            ctx.beginPath();
            ctx.moveTo(x + sx * corner, y);
            ctx.lineTo(x, y);
            ctx.lineTo(x, y + sy * corner);
            ctx.stroke();
        });

    const vignette = ctx.createRadialGradient(width * 0.5, height * 0.45, Math.min(width, height) * 0.2,
        width * 0.5, height * 0.5, Math.max(width, height) * 0.75);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
}

function drawBrick(ctx, width, height, random) {
    ctx.fillStyle = '#d8d1c5';
    ctx.fillRect(0, 0, width, height);

    // mortar grain
    for (let index = 0; index < 2600; index++) {
        const x = random() * width;
        const y = random() * height;
        ctx.fillStyle = `rgba(105, 96, 84, ${0.015 + random() * 0.045})`;
        ctx.fillRect(x, y, 1 + random() * 1.6, 1 + random() * 1.6);
    }

    const brickWidth = 118;
    const brickHeight = 48;
    const gap = 7;
    const brickColors = ['#a53f30', '#b24a38', '#97382a', '#b85543', '#8f3427'];
    const rows = Math.ceil(height / (brickHeight + gap)) + 2;
    const columns = Math.ceil(width / (brickWidth + gap)) + 2;

    for (let row = -1; row < rows; row++) {
        const y = row * (brickHeight + gap);
        const offset = row % 2 === 0 ? 0 : (brickWidth + gap) / 2;
        for (let column = -1; column < columns; column++) {
            const x = column * (brickWidth + gap) + offset;

            // mortar shadow under each brick
            ctx.fillStyle = 'rgba(80, 45, 32, 0.28)';
            ctx.fillRect(x + 2, y + 3, brickWidth, brickHeight);

            const brickColor = brickColors[Math.floor(random() * brickColors.length)];
            ctx.fillStyle = brickColor;
            ctx.fillRect(x, y, brickWidth, brickHeight);

            // speckled clay
            for (let speck = 0; speck < 18; speck++) {
                const speckX = x + random() * brickWidth;
                const speckY = y + random() * brickHeight;
                ctx.fillStyle = random() < 0.5
                    ? `rgba(50, 18, 12, ${0.04 + random() * 0.10})`
                    : `rgba(255, 190, 155, ${0.025 + random() * 0.06})`;
                ctx.fillRect(speckX, speckY, 1 + random() * 2, 1 + random());
            }

            // top highlight and bottom shade
            ctx.fillStyle = 'rgba(255, 205, 170, 0.10)';
            ctx.fillRect(x, y, brickWidth, 2);
            ctx.fillStyle = 'rgba(60, 20, 12, 0.18)';
            ctx.fillRect(x, y + brickHeight - 3, brickWidth, 3);
        }
    }

    const vignette = ctx.createRadialGradient(width * 0.5, height * 0.45, Math.min(width, height) * 0.2,
        width * 0.5, height * 0.5, Math.max(width, height) * 0.75);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
}

const THEMES = [
    { id: 'whiteboard', label: 'Whiteboard', showGrid: true, gridTone: 'dark', needsTexture: false, draw: drawWhiteboard },
    { id: 'blackboard', label: 'Blackboard', showGrid: false, gridTone: 'light', needsTexture: true, draw: drawBlackboard },
    { id: 'woodboard', label: 'Woodboard', showGrid: false, gridTone: 'light', needsTexture: true, draw: drawWoodboard },
    { id: 'grass', label: 'Grass Mat', showGrid: false, gridTone: 'light', needsTexture: true, draw: drawGrass },
    { id: 'cutting-mat', label: 'Self-Healing Mat', showGrid: false, gridTone: 'light', needsTexture: true, draw: drawCuttingMat },
    { id: 'brick', label: 'Brick', showGrid: false, gridTone: 'light', needsTexture: true, draw: drawBrick }
];

function getActiveTheme() {
    return THEMES.find((theme) => theme.id === activeThemeId) || THEMES[0];
}

function buildThemeTexture(themeId, width, height, scale = 1) {
    const theme = THEMES.find((item) => item.id === themeId) || THEMES[0];
    const texture = document.createElement('canvas');
    texture.width = Math.max(1, Math.round(width * scale));
    texture.height = Math.max(1, Math.round(height * scale));
    const context = texture.getContext('2d');
    context.scale(scale, scale);
    theme.draw(context, width, height, themeRandom(theme.id));
    return texture;
}

function invalidateThemeTexture() {
    themeTextureCache.canvas = null;
}

function getThemeTexture() {
    const theme = getActiveTheme();
    if (!theme.needsTexture) return null;
    const width = canvas.width;
    const height = canvas.height;
    if (!width || !height) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cache = themeTextureCache;
    if (cache.canvas && cache.id === theme.id && cache.width === width
        && cache.height === height && cache.dpr === dpr) {
        return cache.canvas;
    }
    themeTextureCache = {
        id: theme.id,
        width,
        height,
        dpr,
        canvas: buildThemeTexture(theme.id, width, height, dpr)
    };
    return themeTextureCache.canvas;
}

function drawThemeBackground(ctx) {
    const theme = getActiveTheme();
    if (!theme.needsTexture) {
        theme.draw(ctx, canvas.width, canvas.height, themeRandom(theme.id));
        return;
    }
    const texture = getThemeTexture();
    if (texture) {
        ctx.drawImage(texture, 0, 0, canvas.width, canvas.height);
    } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
}

function updateThemeMenuSelection() {
    themeOptionButtons.forEach((button) => {
        button.setAttribute('aria-checked', String(button.dataset.theme === activeThemeId));
    });
}

function buildThemePreviews() {
    document.querySelectorAll('[data-theme-preview]').forEach((preview) => {
        const texture = buildThemeTexture(preview.dataset.themePreview, 160, 100);
        preview.style.backgroundImage = `url("${texture.toDataURL('image/png')}")`;
    });
}

function applyTheme(themeId) {
    const nextTheme = THEMES.find((theme) => theme.id === themeId);
    if (!nextTheme || nextTheme.id === activeThemeId) {
        updateThemeMenuSelection();
        return;
    }

    // Leaving the blackboard restores the ink that was active before it.
    if (activeThemeId === 'blackboard' && nextTheme.id !== 'blackboard' && blackboardPreviousInk) {
        const previousInk = blackboardPreviousInk;
        blackboardPreviousInk = null;
        setInkWithoutApplying(previousInk);
    }

    // Entering the blackboard swaps to chalk white without recoloring objects.
    if (nextTheme.id === 'blackboard' && activeThemeId !== 'blackboard') {
        blackboardPreviousInk = ink;
        setInkWithoutApplying(CHALK_INK);
    }

    activeThemeId = nextTheme.id;
    invalidateThemeTexture();
    updateThemeMenuSelection();
    canvas.requestRenderAll();
}

function positionThemesMenu() {
    if (!themesMenu || window.matchMedia('(max-width: 1024px)').matches) return;
    const anchor = themesBtnDesktop || themesBtn;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const menuWidth = themesMenu.offsetWidth || 318;
    const left = Math.min(Math.max(10, rect.left + rect.width / 2 - menuWidth / 2),
        window.innerWidth - menuWidth - 10);
    themesMenu.style.left = `${left}px`;
    themesMenu.style.top = `${rect.bottom + 8}px`;
}

function setThemesMenuOpen(open) {
    if (!themesMenu) return;
    themesMenu.hidden = !open;
    [themesBtn, themesBtnDesktop].forEach((button) => {
        if (button) button.setAttribute('aria-expanded', String(open));
    });
    if (open) {
        positionThemesMenu();
        setColorPopoverOpen(false);
        closeEraserMenu();
    }
}

[themesBtn, themesBtnDesktop].forEach((button) => {
    if (!button) return;
    button.addEventListener('click', (event) => {
        event.stopPropagation();
        setThemesMenuOpen(themesMenu.hidden);
    });
});

if (themesMenu) {
    themesMenu.addEventListener('click', (event) => event.stopPropagation());
    themesMenu.addEventListener('pointerdown', (event) => event.stopPropagation());
    themesMenu.addEventListener('mousedown', (event) => event.stopPropagation());
}

themeOptionButtons.forEach((button) => {
    button.addEventListener('click', () => {
        applyTheme(button.dataset.theme);
        setThemesMenuOpen(false);
        if (window.matchMedia('(max-width: 1024px)').matches) setDrawerOpen(false);
    });
});

document.addEventListener('pointerdown', (event) => {
    if (!themesMenu || themesMenu.hidden) return;
    const onTrigger = (themesBtn && themesBtn.contains(event.target))
        || (themesBtnDesktop && themesBtnDesktop.contains(event.target));
    if (!themesMenu.contains(event.target) && !onTrigger) {
        setThemesMenuOpen(false);
    }
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && themesMenu && !themesMenu.hidden) {
        setThemesMenuOpen(false);
    }
});

window.addEventListener('resize', () => {
    if (!themesMenu || themesMenu.hidden) return;
    positionThemesMenu();
});

// keep the selected theme above the white Fabric background but behind objects
const originalRenderBackground = canvas._renderBackground.bind(canvas);
canvas._renderBackground = function renderBackgroundWithTheme(ctx) {
    originalRenderBackground(ctx);
    const exportMode = exportRenderMode;
    const theme = getActiveTheme();
    const showTheme = exportMode ? exportMode.theme : true;
    const showGrid = exportMode ? exportMode.grid : theme.showGrid;

    if (showTheme) {
        drawThemeBackground(ctx);
    } else {
        // Exports without a theme always get a plain white surface.
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    if (showGrid) {
        ctx.save();
        const vpt = canvas.viewportTransform;
        ctx.transform(vpt[0], vpt[1], vpt[2], vpt[3], vpt[4], vpt[5]);
        renderGrid(ctx, {
            faint: Boolean(exportMode),
            light: showTheme && theme.gridTone === 'light'
        });
        ctx.restore();
    }
};

buildThemePreviews();
updateThemeMenuSelection();


function zoomToPoint(point, zoom) {
    canvas.zoomToPoint(point || new fabric.Point(canvas.width / 2, canvas.height / 2), clampZoom(zoom));
    canvas.requestRenderAll();
}

function zoomBy(factor, point) {
    zoomToPoint(point, canvas.getZoom() * factor);
}

function homeTransform() {
    // put the scene origin in the middle of the viewport so the axes are visible
    return [1, 0, 0, 1, canvas.width / 2, canvas.height / 2];
}

function resetView() {
    canvas.setViewportTransform(homeTransform());
    canvas.requestRenderAll();
}

// Ctrl/Cmd +/-/0
window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') spaceHeld = true;
    const accel = event.ctrlKey || event.metaKey;
    if (!accel) return;
    if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        zoomBy(1.2);
    } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        zoomBy(1 / 1.2);
    } else if (event.key === '0') {
        event.preventDefault();
        resetView();
    }
});
window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') spaceHeld = false;
});

// mouse wheel + trackpad pinch (ctrlKey is set by browsers for pinch gestures)
canvas.on('mouse:wheel', (event) => {
    const wheel = event.e;
    if (wheel.ctrlKey || wheel.altKey || wheel.metaKey) {
        wheel.preventDefault();
        wheel.stopPropagation();
        zoomBy(wheel.deltaY < 0 ? 1.08 : 1 / 1.08, new fabric.Point(wheel.offsetX, wheel.offsetY));
        return;
    }
    // plain wheel pans the infinite canvas
    wheel.preventDefault();
    wheel.stopPropagation();
    const vpt = canvas.viewportTransform.slice();
    vpt[4] -= wheel.deltaX;
    vpt[5] -= wheel.deltaY;
    canvas.setViewportTransform(vpt);
    canvas.requestRenderAll();
});

// middle-button or space+drag panning, available in every tool
canvas.on('mouse:down', (event) => {
    const original = event.e;
    if (original.button === 1 || spaceHeld) {
        isPanning = true;
        panStart = { x: original.clientX, y: original.clientY };
        canvas.setCursor('grabbing');
    }
});
canvas.on('mouse:move', (event) => {
    if (!isPanning || !panStart) return;
    const original = event.e;
    const vpt = canvas.viewportTransform.slice();
    vpt[4] += original.clientX - panStart.x;
    vpt[5] += original.clientY - panStart.y;
    panStart = { x: original.clientX, y: original.clientY };
    canvas.setViewportTransform(vpt);
    canvas.requestRenderAll();
});
canvas.on('mouse:up', () => {
    if (!isPanning) return;
    isPanning = false;
    panStart = null;
    canvas.setCursor(canvas.defaultCursor || 'default');
});

// touch: one finger pans, two fingers pinch-zoom
const activeTouches = new Map();
let pinchStart = null;

canvasElement.addEventListener('touchstart', (event) => {
    for (const touch of event.changedTouches) activeTouches.set(touch.identifier, touch);
    if (activeTouches.size === 2) {
        const [a, b] = [...activeTouches.values()];
        pinchStart = {
            distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
            zoom: canvas.getZoom(),
            center: new fabric.Point((a.clientX + b.clientX) / 2 - canvasElement.getBoundingClientRect().left,
                (a.clientY + b.clientY) / 2 - canvasElement.getBoundingClientRect().top)
        };
        // a pinch must not leave a half-drawn shape or eraser stroke behind
        if (activeShape) {
            canvas.remove(activeShape);
            activeShape = null;
            dragStart = null;
            freehandPoints = [];
        }
        eraserStroke = null;
        hideEraserCursor();
    }
}, { passive: true });

canvasElement.addEventListener('touchmove', (event) => {
    for (const touch of event.changedTouches) activeTouches.set(touch.identifier, touch);
    if (activeTouches.size !== 2 || !pinchStart) return;
    event.preventDefault();
    const [a, b] = [...activeTouches.values()];
    const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (!pinchStart.distance) return;
    zoomToPoint(pinchStart.center, pinchStart.zoom * (distance / pinchStart.distance));
}, { passive: false });

function endTouch(event) {
    for (const touch of event.changedTouches) activeTouches.delete(touch.identifier);
    if (activeTouches.size < 2) pinchStart = null;
}
canvasElement.addEventListener('touchend', endTouch, { passive: true });
canvasElement.addEventListener('touchcancel', endTouch, { passive: true });

renderSwatches();
applyInk(ink);

function setTool(tool) {
    activeTool = tool;
    activeShape = null;
    dragStart = null;
    freehandPoints = [];
    canvas.isDrawingMode = false;
    canvas.selection = tool === 'select';
    canvas.skipTargetFind = !['select', 'fill', 'eraser'].includes(tool);
    canvas.defaultCursor = tool === 'fill'
        ? 'cell'
        : (tool === 'select' ? 'default' : (tool === 'eraser' ? 'none' : 'crosshair'));
    canvas.forEachObject((object) => {
        object.selectable = tool === 'select';
        object.evented = tool === 'select';
    });

    toolButtons.forEach((button) => {
        const selected = button.dataset.tool === tool;
        button.classList.toggle('active', selected);
        button.setAttribute('aria-pressed', String(selected));
    });

    if (eraserButton) {
        const eraserSelected = tool === 'eraser';
        eraserButton.classList.toggle('active', eraserSelected);
        eraserButton.setAttribute('aria-pressed', String(eraserSelected));
    }
    if (tool !== 'eraser') {
        eraserStroke = null;
        closeEraserMenu();
        hideEraserCursor();
    }

    canvas.requestRenderAll();
}

function pointFor(event) {
    return event.scenePoint || canvas.getPointer(event.e);
}

function createShape(kind, start) {
    const common = {
        left: start.x,
        top: start.y,
        fill: 'rgba(0,0,0,0)',
        stroke: ink,
        strokeWidth,
        objectCaching: false,
        selectable: false,
        evented: false,
        originX: 'left',
        originY: 'top'
    };

    if (kind === 'rectangle') return new fabric.Rect({ ...common, width: 1, height: 1 });
    if (kind === 'ellipse') return new fabric.Ellipse({ ...common, rx: 0.5, ry: 0.5 });
    if (kind === 'line') {
        return new fabric.Line([start.x, start.y, start.x + 1, start.y + 1], {
            ...common,
            fill: null,
            strokeLineCap: 'round',
            strokeUniform: true
        });
    }
    return null;
}

// a plain line with a triangular arrow head only at the end point
function createArrow(start, end) {
    const headLength = 12 + strokeWidth * 2;
    const headWidth = 5 + strokeWidth * 0.8;
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const left = new fabric.Point(
        end.x - Math.cos(angle) * headLength - Math.sin(angle) * headWidth,
        end.y - Math.sin(angle) * headLength + Math.cos(angle) * headWidth
    );
    const right = new fabric.Point(
        end.x - Math.cos(angle) * headLength + Math.sin(angle) * headWidth,
        end.y - Math.sin(angle) * headLength - Math.cos(angle) * headWidth
    );
    // line stops at the arrow base so it does not poke through the head
    const base = new fabric.Point(
        end.x - Math.cos(angle) * headLength,
        end.y - Math.sin(angle) * headLength
    );
    const commands = [
        ['M', start.x, start.y],
        ['L', base.x, base.y],
        ['M', left.x, left.y],
        ['L', end.x, end.y],
        ['L', right.x, right.y],
        ['Z']
    ];
    return new fabric.Path(commands, {
        fill: ink,
        stroke: ink,
        strokeWidth,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        objectCaching: false,
        selectable: false,
        evented: false
    });
}

function createFreehandPath(points) {
    const commands = [['M', points[0].x, points[0].y]];
    for (let index = 1; index < points.length; index += 1) {
        commands.push(['L', points[index].x, points[index].y]);
    }
    if (points.length === 1) {
        commands.push(['L', points[0].x + 0.1, points[0].y + 0.1]);
    }
    return new fabric.Path(commands, {
        fill: null,
        stroke: ink,
        strokeWidth,
        strokeLineCap: 'round',
        strokeLineJoin: 'round',
        objectCaching: false,
        selectable: false,
        evented: false
    });
}

function addText(point) {
    const text = new fabric.IText('Text', {
        left: point.x,
        top: point.y,
        fontFamily: 'Arial, sans-serif',
        fontSize: 24,
        fill: ink,
        editable: true
    });
    canvas.add(text);
    canvas.setActiveObject(text);
    text.enterEditing();
    text.selectAll();
    setTool('select');
}

function floodFill(x, y, fillColor) {
    const ctx = canvas.getContext();
    const width = canvas.width;
    const height = canvas.height;
    const image = ctx.getImageData(0, 0, width, height);
    const data = image.data;
    const startX = Math.round(x);
    const startY = Math.round(y);
    const index = (startY * width + startX) * 4;
    const target = [data[index], data[index + 1], data[index + 2], data[index + 3]];

    // parse "rgba(r, g, b, a)"
    const parts = fillColor.match(/rgba?\(([^)]+)\)/i)[1].split(',').map(Number);
    const fill = [parts[0], parts[1], parts[2], Math.round((parts[3] ?? 1) * 255)];
    if (target.every((value, i) => Math.abs(value - fill[i]) < 10)) return; // already filled

    const visited = new Uint8Array(width * height);
    const queue = [[startX, startY]];
    while (queue.length) {
        const [cx, cy] = queue.pop();
        if (cx < 0 || cy < 0 || cx >= width || cy >= height) continue;
        const key = cy * width + cx;
        if (visited[key]) continue;
        visited[key] = 1;
        const i = key * 4;
        if (Math.abs(data[i] - target[0]) > 10 ||
            Math.abs(data[i + 1] - target[1]) > 10 ||
            Math.abs(data[i + 2] - target[2]) > 10 ||
            Math.abs(data[i + 3] - target[3]) > 10) continue;
        data[i] = fill[0];
        data[i + 1] = fill[1];
        data[i + 2] = fill[2];
        data[i + 3] = fill[3];
        queue.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
    ctx.putImageData(image, 0, 0);
}

function fillAt(point) {
    // find the topmost object under the click so fills stay editable/vector
    const fabricPoint = new fabric.Point(point.x, point.y);
    const objects = canvas.getObjects();
    let target = null;
    for (let index = objects.length - 1; index >= 0; index -= 1) {
        const object = objects[index];
        if (object.containsPoint && object.containsPoint(fabricPoint)) {
            target = object;
            break;
        }
    }
    if (target && !(target instanceof fabric.FabricText) && target.fill !== undefined) {
        target.set('fill', ink);
        target.setCoords();
        canvas.requestRenderAll();
        scheduleHistory();
        return;
    }
    // fallback: pixel flood fill on the flattened canvas
    floodFill(point.x, point.y, ink);
    canvas.requestRenderAll();
}

canvas.on('mouse:down', (event) => {
    const point = pointFor(event);
    if (activeTool === 'eraser') {
        if (event.e.button === 1 || spaceHeld) return;
        startEraserStroke(point);
        return;
    }
    if (activeTool === 'text') {
        addText(point);
        return;
    }
    if (activeTool === 'fill') {
        fillAt(point);
        return;
    }
    if (activeTool === 'freehand') {
        freehandPoints = [point];
        activeShape = createFreehandPath(freehandPoints);
        canvas.add(activeShape);
        return;
    }
    if (!['rectangle', 'ellipse', 'line', 'connector'].includes(activeTool)) return;

    dragStart = point;
    activeShape = activeTool === 'connector'
        ? createArrow(point, { x: point.x + 1, y: point.y + 1 })
        : createShape(activeTool, point);
    canvas.add(activeShape);
});

canvas.on('mouse:move', (event) => {
    const point = pointFor(event);
    if (activeTool === 'eraser') {
        updateEraserCursor(point);
        if (eraserStroke) extendEraserStroke(point);
        return;
    }
    if (!activeShape) return;

    if (activeTool === 'freehand') {
        const previousPath = activeShape;
        freehandPoints.push(point);
        activeShape = createFreehandPath(freehandPoints);
        canvas.remove(previousPath);
        canvas.add(activeShape);
        return;
    }

    if (!dragStart) return;
    const left = Math.min(dragStart.x, point.x);
    const top = Math.min(dragStart.y, point.y);
    const width = Math.max(Math.abs(point.x - dragStart.x), 1);
    const height = Math.max(Math.abs(point.y - dragStart.y), 1);

    if (activeTool === 'rectangle') {
        activeShape.set({ left, top, width, height });
    } else if (activeTool === 'ellipse') {
        activeShape.set({ left, top, rx: width / 2, ry: height / 2 });
    } else if (activeTool === 'connector') {
        const previousArrow = activeShape;
        activeShape = createArrow(dragStart, point);
        canvas.remove(previousArrow);
        canvas.add(activeShape);
    } else {
        const previousLine = activeShape;
        activeShape = createShape(activeTool, dragStart);
        activeShape.set({ x1: dragStart.x, y1: dragStart.y, x2: point.x, y2: point.y });
        canvas.remove(previousLine);
        canvas.add(activeShape);
    }

    activeShape.setCoords();
    canvas.requestRenderAll();
});

canvas.on('mouse:up', (event) => {
    if (activeTool === 'eraser') {
        finishEraserStroke();
        if (event.e && event.e.pointerType === 'touch') hideEraserCursor();
        return;
    }
    if (activeShape) {
        activeShape.selectable = true;
        activeShape.evented = true;
        activeShape.setCoords();
    }
    activeShape = null;
    dragStart = null;
    freehandPoints = [];
    canvas.requestRenderAll();
    if (activeTool === 'text') setTool('select');
    scheduleHistory();
});

toolButtons.forEach((button) => button.addEventListener('click', () => setTool(button.dataset.tool)));

/* ------------------------------------------------------------------
   Import images (PNG/JPG/WEBP/GIF/BMP/AVIF/ICO) and SVG files.
   SVGs are parsed into Fabric objects so they stay sharp at any zoom;
   if an SVG cannot be parsed, it falls back to an embedded image.
   ------------------------------------------------------------------ */
const importInput = document.getElementById('importInput');
const importButtons = [
    document.getElementById('importBtnDesktop'),
    document.getElementById('placeholderRight')
].filter(Boolean);

function isSupportedImport(file) {
    if (file.type && file.type.startsWith('image/')) return true;
    return /\.(svg|png|jpe?g|webp|gif|bmp|avif|ico)$/i.test(file.name || '');
}

function isSvgFile(file) {
    return file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');
}

function readImportFile(file, mode) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error || new Error(`Could not read ${file.name}.`));
        if (mode === 'text') reader.readAsText(file);
        else reader.readAsDataURL(file);
    });
}

async function createSvgObject(file) {
    const source = await readImportFile(file, 'text');
    const result = await fabric.loadSVGFromString(source);
    const objects = (result.objects || []).filter(Boolean);
    if (objects.length === 0) throw new Error(`No drawable shapes found in ${file.name}.`);
    if (objects.length === 1) return objects[0];
    return fabric.util.groupSVGElements(objects, result.options);
}

async function createImportedObject(file) {
    if (isSvgFile(file)) {
        try {
            return await createSvgObject(file);
        } catch (error) {
            // Complex SVGs (filters, masks, foreignObject) may not parse; use the browser renderer.
            console.warn(`Falling back to image import for ${file.name}:`, error);
        }
    }
    const dataUrl = await readImportFile(file, 'dataURL');
    return fabric.FabricImage.fromURL(dataUrl);
}

function visibleSceneCenter() {
    return fabric.util.transformPoint(
        new fabric.Point(canvas.width / 2, canvas.height / 2),
        fabric.util.invertTransform(canvas.viewportTransform)
    );
}

function placeImportedObject(object, index) {
    // Fit large artwork inside the current view, but never enlarge small files.
    object.setCoords();
    const natural = object.getBoundingRect();
    const zoom = canvas.getZoom() || 1;
    const maxWidth = (canvas.width / zoom) * 0.7;
    const maxHeight = (canvas.height / zoom) * 0.7;
    const width = Number.isFinite(natural.width) && natural.width > 0 ? natural.width : 1;
    const height = Number.isFinite(natural.height) && natural.height > 0 ? natural.height : 1;
    const scale = Math.min(maxWidth / width, maxHeight / height, 1);

    object.set({
        scaleX: object.scaleX * scale,
        scaleY: object.scaleY * scale
    });
    object.setCoords();

    const bounds = object.getBoundingRect();
    const center = visibleSceneCenter();
    const cascade = (index % 10) * 18;
    object.set({
        left: object.left + center.x + cascade - (bounds.left + bounds.width / 2),
        top: object.top + center.y + cascade - (bounds.top + bounds.height / 2),
        selectable: true,
        evented: true,
        hoverCursor: 'move'
    });
    object.setCoords();
}

async function importFiles(files) {
    const previousTool = activeTool;
    setTool('select');

    let added = 0;
    const failed = [];
    for (const [index, file] of files.entries()) {
        if (!isSupportedImport(file)) {
            failed.push(`${file.name} (unsupported file type)`);
            continue;
        }
        try {
            const object = await createImportedObject(file);
            placeImportedObject(object, index);
            canvas.add(object);
            canvas.setActiveObject(object);
            added += 1;
        } catch (error) {
            console.error(`Import failed for ${file.name}:`, error);
            failed.push(file.name);
        }
    }

    canvas.requestRenderAll();
    if (added) scheduleHistory();
    if (added === 0) {
        setTool(previousTool);
        alert(`Could not import ${failed.length === 1 ? failed[0] : 'the selected files'}.`);
    } else if (failed.length) {
        alert(`Imported ${added} file${added === 1 ? '' : 's'}, but could not import:\n${failed.join('\n')}`);
    }
}

importButtons.forEach((button) => {
    button.addEventListener('click', () => {
        setDrawerOpen(false); // on mobile the button lives in the drawer
        importInput.value = ''; // allow re-importing the same file
        importInput.click();
    });
});

importInput.addEventListener('change', () => {
    const files = [...importInput.files];
    if (files.length) importFiles(files);
});

/* ------------------------------------------------------------------
   Undo / redo history. A snapshot is the Fabric scene JSON, so it
   covers drawing, shapes, text, imports, fills, moves and erasing.
   ------------------------------------------------------------------ */
function updateHistoryButtons() {
    const canUndo = historyIndex > 0;
    const canRedo = historyIndex >= 0 && historyIndex < historyStates.length - 1;
    undoButtons.forEach((button) => { button.disabled = !canUndo; });
    redoButtons.forEach((button) => { button.disabled = !canRedo; });
}

function commitHistory() {
    if (historySuspended) return;
    // Never capture a half-drawn shape or a mid-erase state.
    if (activeShape || eraserStroke) return;
    const snapshot = JSON.stringify(canvas.toObject());
    if (historyIndex >= 0 && historyStates[historyIndex] === snapshot) {
        updateHistoryButtons();
        return;
    }
    historyStates = historyStates.slice(0, historyIndex + 1);
    historyStates.push(snapshot);
    if (historyStates.length > HISTORY_LIMIT) historyStates.shift();
    historyIndex = historyStates.length - 1;
    updateHistoryButtons();
}

function scheduleHistory() {
    if (historySuspended) return;
    clearTimeout(historyTimer);
    historyTimer = setTimeout(() => {
        historyTimer = null;
        // Do not capture a half-drawn shape or a mid-erase state.
        if (activeShape || eraserStroke) return;
        commitHistory();
    }, 180);
}

function flushHistory() {
    if (!historyTimer) return;
    clearTimeout(historyTimer);
    historyTimer = null;
    commitHistory();
}

async function restoreHistory(index) {
    if (historyBusy) return;
    const snapshot = historyStates[index];
    if (!snapshot) return;

    historyBusy = true;
    historySuspended = true;
    clearTimeout(historyTimer);
    historyTimer = null;
    canvas.discardActiveObject();
    try {
        await canvas.loadFromJSON(snapshot);
        historyIndex = index;
        setTool(activeTool);
        canvas.requestRenderAll();
    } catch (error) {
        console.error('Could not restore the canvas history:', error);
    } finally {
        historySuspended = false;
        historyBusy = false;
        updateHistoryButtons();
    }
}

function undoCanvas() {
    if (historyBusy) return;
    flushHistory();
    if (historyIndex > 0) restoreHistory(historyIndex - 1);
}

function redoCanvas() {
    if (historyBusy) return;
    flushHistory();
    if (historyIndex >= 0 && historyIndex < historyStates.length - 1) {
        restoreHistory(historyIndex + 1);
    }
}

undoButtons.forEach((button) => button.addEventListener('click', undoCanvas));
redoButtons.forEach((button) => button.addEventListener('click', redoCanvas));

canvas.on('object:added', scheduleHistory);
canvas.on('object:removed', scheduleHistory);
canvas.on('object:modified', scheduleHistory);
canvas.on('text:changed', scheduleHistory);
canvas.on('text:editing:exited', scheduleHistory);

window.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const target = event.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    const active = canvas.getActiveObject();
    if (active && active.isEditing) return; // let the text editor handle its own undo
    const key = event.key.toLowerCase();
    if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undoCanvas();
    } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
        event.preventDefault();
        redoCanvas();
    }
});

/* ------------------------------------------------------------------
   Eraser: partial stroke removal by default, whole-object removal
   when "object eraser" is checked.
   ------------------------------------------------------------------ */
function setEraserMenuOpen(open) {
    if (!eraserMenu) return;
    eraserMenu.hidden = !open;
    if (eraserButton) eraserButton.setAttribute('aria-expanded', String(open));
}

function closeEraserMenu() {
    setEraserMenuOpen(false);
}

function refreshEraserSize() {
    const value = eraserSizeInput ? Number(eraserSizeInput.value) : 24;
    eraserSize = Number.isFinite(value) && value > 0 ? value : 24;
    if (eraserSizeValue) eraserSizeValue.textContent = `${eraserSize} px`;
}

function updateEraserCursorSize() {
    if (!eraserCursor || eraserCursor.hidden) return;
    const diameter = Math.max(4, eraserSize * canvas.getZoom());
    eraserCursor.style.width = `${diameter}px`;
    eraserCursor.style.height = `${diameter}px`;
}

function updateEraserCursor(point) {
    if (!eraserCursor || activeTool !== 'eraser') return;
    const rect = canvas.upperCanvasEl.getBoundingClientRect();
    const screenPoint = fabric.util.transformPoint(point, canvas.viewportTransform);
    eraserCursor.hidden = false;
    updateEraserCursorSize();
    eraserCursor.style.left = `${rect.left + screenPoint.x}px`;
    eraserCursor.style.top = `${rect.top + screenPoint.y}px`;
}

function hideEraserCursor() {
    if (eraserCursor) eraserCursor.hidden = true;
}

function startEraserStroke(point) {
    canvas.discardActiveObject();
    eraserStroke = { points: [point] };
    canvas.requestRenderAll();
}

function extendEraserStroke(point) {
    if (!eraserStroke) return;
    const points = eraserStroke.points;
    const last = points[points.length - 1];
    const minStep = Math.max(1, eraserSize / 6);
    if (Math.hypot(point.x - last.x, point.y - last.y) >= minStep) points.push(point);
}

function finishEraserStroke() {
    if (!eraserStroke) return;
    const points = eraserStroke.points;
    eraserStroke = null;
    applyEraserStroke(points);
}

function pointSegmentDistance(point, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared === 0) return Math.hypot(point.x - a.x, point.y - a.y);
    let t = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

function segmentsIntersect(a, b, c, d) {
    const determinant = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
    if (Math.abs(determinant) < 1e-9) return false;
    const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / determinant;
    const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / determinant;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

function segmentDistance(a, b, c, d) {
    if (segmentsIntersect(a, b, c, d)) return 0;
    return Math.min(
        pointSegmentDistance(a, c, d),
        pointSegmentDistance(b, c, d),
        pointSegmentDistance(c, a, b),
        pointSegmentDistance(d, a, b)
    );
}

function segmentHitsEraser(a, b, eraserPoints, radius) {
    for (const point of eraserPoints) {
        if (pointSegmentDistance(point, a, b) <= radius) return true;
    }
    for (let index = 0; index < eraserPoints.length - 1; index += 1) {
        if (segmentDistance(a, b, eraserPoints[index], eraserPoints[index + 1]) <= radius) return true;
    }
    return false;
}

function pointInRect(point, rect) {
    return point.x >= rect.left && point.x <= rect.left + rect.width &&
        point.y >= rect.top && point.y <= rect.top + rect.height;
}

function segmentIntersectsRect(a, b, rect) {
    if (pointInRect(a, rect) || pointInRect(b, rect)) return true;
    const corners = [
        { x: rect.left, y: rect.top },
        { x: rect.left + rect.width, y: rect.top },
        { x: rect.left + rect.width, y: rect.top + rect.height },
        { x: rect.left, y: rect.top + rect.height }
    ];
    for (let index = 0; index < 4; index += 1) {
        if (segmentsIntersect(a, b, corners[index], corners[(index + 1) % 4])) return true;
    }
    return false;
}

function polylineIntersectsRect(points, rect) {
    for (const point of points) {
        if (pointInRect(point, rect)) return true;
    }
    for (let index = 0; index < points.length - 1; index += 1) {
        if (segmentIntersectsRect(points[index], points[index + 1], rect)) return true;
    }
    return false;
}

function isStrokePath(object) {
    if (!(object instanceof fabric.Path)) return false;
    const fill = object.fill;
    if (!fill || fill === 'transparent') return true;
    return typeof fill === 'string' &&
        /^rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0(?:\.0+)?\s*\)$/i.test(fill);
}

function strokePathPoints(object) {
    if (!Array.isArray(object.path) || object.path.length < 2) return null;
    const matrix = object.calcTransformMatrix();
    // Fabric renders path commands shifted by -pathOffset, so the same shift
    // must be applied before mapping them into scene coordinates.
    const offset = object.pathOffset || { x: 0, y: 0 };
    const points = [];
    for (const command of object.path) {
        const name = Array.isArray(command) ? command[0] : (command && (command[0] ?? command.command));
        const x = Array.isArray(command) ? command[1] : (command && (command[1] ?? command.x));
        const y = Array.isArray(command) ? command[2] : (command && (command[2] ?? command.y));
        if ((name !== 'M' && name !== 'L') || !Number.isFinite(x) || !Number.isFinite(y)) return null;
        points.push(fabric.util.transformPoint(new fabric.Point(x - offset.x, y - offset.y), matrix));
    }
    return points;
}

function strokeScale(object) {
    const matrix = object.calcTransformMatrix();
    const scaleX = Math.hypot(matrix[0], matrix[1]);
    const scaleY = Math.hypot(matrix[2], matrix[3]);
    const scale = (scaleX + scaleY) / 2;
    return Number.isFinite(scale) && scale > 0 ? scale : 1;
}

function pathTouchesEraser(points, eraserPoints, radius) {
    for (let index = 0; index < points.length - 1; index += 1) {
        if (segmentHitsEraser(points[index], points[index + 1], eraserPoints, radius)) return true;
    }
    return false;
}

function objectTouchedByEraser(object, eraserPoints, radius) {
    const bounds = object.getBoundingRect();
    const rect = {
        left: bounds.left - radius,
        top: bounds.top - radius,
        width: bounds.width + radius * 2,
        height: bounds.height + radius * 2
    };
    if (!polylineIntersectsRect(eraserPoints, rect)) return false;

    const points = strokePathPoints(object);
    if (points) return pathTouchesEraser(points, eraserPoints, radius);
    return true;
}

function strokeStyleFor(object) {
    const scale = object.strokeUniform ? 1 : strokeScale(object);
    return {
        fill: object.fill,
        stroke: object.stroke,
        strokeWidth: (object.strokeWidth || 1) * scale,
        strokeLineCap: object.strokeLineCap,
        strokeLineJoin: object.strokeLineJoin,
        strokeMiterLimit: object.strokeMiterLimit,
        strokeDashArray: object.strokeDashArray ? [...object.strokeDashArray] : null,
        strokeDashOffset: object.strokeDashOffset,
        opacity: object.opacity,
        shadow: object.shadow,
        visible: object.visible,
        selectable: object.selectable,
        evented: object.evented,
        objectCaching: object.objectCaching,
        paintFirst: object.paintFirst,
        strokeUniform: false,
        noScaleCache: object.noScaleCache,
        hoverCursor: object.hoverCursor
    };
}

function splitStrokePath(object, eraserPoints, radius) {
    const points = strokePathPoints(object);
    if (!points || points.length < 2) return false;
    const strokeWidth = (object.strokeWidth || 0) * (object.strokeUniform ? 1 : strokeScale(object));
    const hitRadius = radius + strokeWidth / 2;

    const hits = [];
    let anyHit = false;
    for (let index = 0; index < points.length - 1; index += 1) {
        const hit = segmentHitsEraser(points[index], points[index + 1], eraserPoints, hitRadius);
        hits.push(hit);
        anyHit = anyHit || hit;
    }
    if (!anyHit) return false;

    const runs = [];
    let run = null;
    for (let index = 0; index < hits.length; index += 1) {
        if (!hits[index]) {
            if (!run) run = [points[index]];
            run.push(points[index + 1]);
        } else if (run) {
            if (run.length > 1) runs.push(run);
            run = null;
        }
    }
    if (run && run.length > 1) runs.push(run);

    const objectIndex = canvas.getObjects().indexOf(object);
    canvas.remove(object);
    runs.forEach((partPoints, offset) => {
        const commands = partPoints.map((point, index) => [
            index === 0 ? 'M' : 'L',
            point.x,
            point.y
        ]);
        const part = new fabric.Path(commands, strokeStyleFor(object));
        part.setCoords();
        canvas.insertAt(objectIndex + offset, part);
    });
    return true;
}

function applyEraserStroke(points) {
    if (!points.length) return;
    const radius = Math.max(1, eraserSize / 2);
    const objects = canvas.getObjects().slice();

    if (objectEraserEnabled) {
        objects.forEach((object) => {
            if (object.visible && objectTouchedByEraser(object, points, radius)) {
                canvas.remove(object);
            }
        });
    } else {
        objects.forEach((object) => {
            if (!object.visible || !isStrokePath(object)) return;
            const bounds = object.getBoundingRect();
            const strokeWidth = (object.strokeWidth || 0) * (object.strokeUniform ? 1 : strokeScale(object));
            const padding = radius + strokeWidth / 2;
            const rect = {
                left: bounds.left - padding,
                top: bounds.top - padding,
                width: bounds.width + padding * 2,
                height: bounds.height + padding * 2
            };
            if (!polylineIntersectsRect(points, rect)) return;
            splitStrokePath(object, points, radius);
        });
    }

    canvas.requestRenderAll();
    scheduleHistory();
}

function setObjectEraser(enabled) {
    objectEraserEnabled = enabled;
    if (objectEraserToggle) objectEraserToggle.checked = enabled;
}

if (eraserButton) {
    eraserButton.addEventListener('click', (event) => {
        event.stopPropagation();
        if (activeTool === 'eraser') {
            setEraserMenuOpen(eraserMenu ? eraserMenu.hidden : false);
        } else {
            // First press always activates the plain stroke eraser.
            setObjectEraser(false);
            setTool('eraser');
            closeEraserMenu();
        }
    });
}

if (eraserSizeInput) {
    eraserSizeInput.addEventListener('input', refreshEraserSize);
    eraserSizeInput.addEventListener('wheel', (event) => {
        event.preventDefault();
        const delta = event.deltaY < 0 ? 2 : -2;
        const next = Math.min(80, Math.max(4, Number(eraserSizeInput.value) + delta));
        eraserSizeInput.value = String(next);
        refreshEraserSize();
        updateEraserCursorSize();
    }, { passive: false });
}

if (objectEraserToggle) {
    setObjectEraser(objectEraserToggle.checked);
    objectEraserToggle.addEventListener('change', () => {
        setObjectEraser(objectEraserToggle.checked);
    });
}

document.addEventListener('pointerdown', (event) => {
    if (!eraserMenu || eraserMenu.hidden) return;
    if (eraserMenu.contains(event.target) || (eraserButton && eraserButton.contains(event.target))) return;
    closeEraserMenu();
});

window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && eraserMenu && !eraserMenu.hidden) closeEraserMenu();
});

canvas.on('mouse:out', hideEraserCursor);

function selectedObjects() {
    const activeObject = canvas.getActiveObject();
    if (!activeObject) return [];
    return activeObject instanceof fabric.ActiveSelection ? activeObject.getObjects() : [activeObject];
}

function changeThickness(delta) {
    strokeWidth = Math.max(1, strokeWidth + delta);
    thicknessValue.value = `${strokeWidth} px`;
    thicknessValue.textContent = `${strokeWidth} px`;
    const targets = selectedObjects();
    targets.forEach((object) => {
        if (!(object instanceof fabric.FabricText) && typeof object.strokeWidth === 'number') {
            object.set('strokeWidth', strokeWidth);
            object.setCoords();
        }
    });
    canvas.requestRenderAll();
    if (targets.length) scheduleHistory();
}

thicknessDown.addEventListener('click', () => changeThickness(-1));
thicknessUp.addEventListener('click', () => changeThickness(1));

clearButton.addEventListener('click', () => {
    canvas.discardActiveObject();
    canvas.getObjects().slice().forEach((object) => canvas.remove(object));
    canvas.requestRenderAll();
    scheduleHistory();
});

function resizeCanvas() {
    const firstLayout = !canvas.viewportTransform;
    canvas.setDimensions({
        width: window.innerWidth,
        height: Math.max(window.innerHeight - document.getElementById('controls').offsetHeight, 1)
    });
    invalidateThemeTexture();
    // keep the scene origin centered; also recenter once on first layout
    const vpt = canvas.viewportTransform;
    if (firstLayout) {
        canvas.setViewportTransform(homeTransform());
    } else {
        const zoom = vpt[0];
        const vptCenter = [zoom, 0, 0, zoom, canvas.width / 2, canvas.height / 2];
        canvas.setViewportTransform(vptCenter);
    }
    canvas.requestRenderAll();
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const exportModal = document.getElementById('exportModal');
const exportCancel = document.getElementById('exportCancel');
const exportConfirm = document.getElementById('exportConfirm');

function selectedFormats() {
    return [...exportModal.querySelectorAll('input[name="exportFormat"]:checked')]
        .map((input) => input.value);
}

function openExportModal() {
    exportModal.hidden = false;
    exportConfirm.focus();
}

function closeExportModal() {
    exportModal.hidden = true;
}

exportCancel.addEventListener('click', closeExportModal);
exportModal.addEventListener('click', (event) => {
    if (event.target === exportModal) closeExportModal();
});
window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !exportModal.hidden) closeExportModal();
});

function svgNumber(value) {
    return Number(value.toFixed(3));
}

function svgPaint(rgbaString) {
    const match = /^rgba?\(([^)]+)\)$/.exec(String(rgbaString).trim());
    if (!match) return { color: rgbaString, opacity: 1 };
    const [red, green, blue, alpha = 1] = match[1].split(',').map(Number);
    return {
        color: `rgb(${red}, ${green}, ${blue})`,
        opacity: Number.isFinite(alpha) ? alpha : 1
    };
}

function buildGridSVG(viewBox, light) {
    const [boxX, boxY, boxWidth, boxHeight] = viewBox;
    const zoom = canvas.viewportTransform[0] || 1;
    const palette = gridPalette({ faint: true, light });
    const left = boxX;
    const top = boxY;
    const right = boxX + boxWidth;
    const bottom = boxY + boxHeight;
    const minorStep = GRID_SIZE;
    const majorStep = GRID_SIZE * GRID_MAJOR;
    const strongStep = majorStep * GRID_MAJOR;
    const showMinor = zoom * GRID_SIZE >= 8;
    const lineWidth = 1 / zoom;
    const parts = ['<g class="plotter-export-grid">'];

    const addLines = (step, rgbaString) => {
        const paint = svgPaint(rgbaString);
        const startX = Math.floor(left / step) * step;
        const startY = Math.floor(top / step) * step;
        for (let x = startX; x <= right; x += step) {
            parts.push(`<line x1="${svgNumber(x)}" y1="${svgNumber(top)}" x2="${svgNumber(x)}" y2="${svgNumber(bottom)}" stroke="${paint.color}" stroke-opacity="${paint.opacity}" stroke-width="${svgNumber(lineWidth)}"/>`);
        }
        for (let y = startY; y <= bottom; y += step) {
            parts.push(`<line x1="${svgNumber(left)}" y1="${svgNumber(y)}" x2="${svgNumber(right)}" y2="${svgNumber(y)}" stroke="${paint.color}" stroke-opacity="${paint.opacity}" stroke-width="${svgNumber(lineWidth)}"/>`);
        }
    };

    if (showMinor) addLines(minorStep, palette.minor);
    addLines(majorStep, palette.major);
    addLines(strongStep, palette.strong);

    const axisPaint = svgPaint(palette.axis);
    if (boxY <= 0 && bottom >= 0) {
        parts.push(`<line x1="${svgNumber(left)}" y1="0" x2="${svgNumber(right)}" y2="0" stroke="${axisPaint.color}" stroke-opacity="${axisPaint.opacity}" stroke-width="${svgNumber(lineWidth)}"/>`);
    }
    if (boxX <= 0 && right >= 0) {
        parts.push(`<line x1="0" y1="${svgNumber(top)}" x2="0" y2="${svgNumber(bottom)}" stroke="${axisPaint.color}" stroke-opacity="${axisPaint.opacity}" stroke-width="${svgNumber(lineWidth)}"/>`);
    }

    let labelStep = majorStep;
    while (zoom * labelStep < 46) labelStep *= GRID_MAJOR;
    const labelPaint = svgPaint(palette.label);
    const axisY = Math.min(Math.max(0, top), bottom);
    const axisX = Math.min(Math.max(0, left), right);
    parts.push(`<g font-family="-apple-system, Segoe UI, Roboto, sans-serif" font-size="${svgNumber(11 / zoom)}" fill="${labelPaint.color}" fill-opacity="${labelPaint.opacity}">`);
    const startLabelX = Math.floor(left / labelStep) * labelStep;
    const startLabelY = Math.floor(top / labelStep) * labelStep;
    for (let x = startLabelX; x <= right; x += labelStep) {
        if (x === 0) continue;
        parts.push(`<text x="${svgNumber(x + 3 / zoom)}" y="${svgNumber(axisY + 4 / zoom)}" text-anchor="middle" dominant-baseline="hanging">${x}</text>`);
    }
    for (let y = startLabelY; y <= bottom; y += labelStep) {
        if (y === 0) continue;
        parts.push(`<text x="${svgNumber(axisX - 4 / zoom)}" y="${svgNumber(y + 3 / zoom)}" text-anchor="end" dominant-baseline="middle">${y}</text>`);
    }
    parts.push('</g></g>');
    return parts.join('');
}

function buildThemeSVGImage(viewBox) {
    const theme = getActiveTheme();
    if (!theme.needsTexture) return '';
    const texture = getThemeTexture();
    if (!texture) return '';
    const [boxX, boxY, boxWidth, boxHeight] = viewBox;
    const href = texture.toDataURL('image/png');
    return `<image x="${svgNumber(boxX)}" y="${svgNumber(boxY)}" width="${svgNumber(boxWidth)}" height="${svgNumber(boxHeight)}" preserveAspectRatio="none" xlink:href="${href}"/>`;
}

function buildExportSVG(includeGrid, includeTheme) {
    // Let Fabric emit no background rectangle of its own; the background is
    // rebuilt below so the grid/theme toggles are applied consistently.
    const previousBackground = canvas.backgroundColor;
    canvas.backgroundColor = '';
    let svg;
    try {
        svg = canvas.toSVG();
    } finally {
        canvas.backgroundColor = previousBackground;
    }

    const viewBoxMatch = /viewBox="([^"]+)"/.exec(svg);
    if (!viewBoxMatch) return svg;
    const viewBox = viewBoxMatch[1].trim().split(/\s+/).map(Number);
    if (viewBox.length !== 4 || viewBox.some((value) => !Number.isFinite(value))) return svg;

    const [boxX, boxY, boxWidth, boxHeight] = viewBox;
    const pieces = [`<rect x="${svgNumber(boxX)}" y="${svgNumber(boxY)}" width="${svgNumber(boxWidth)}" height="${svgNumber(boxHeight)}" fill="#ffffff"/>`];
    if (includeTheme) {
        const themeImage = buildThemeSVGImage(viewBox);
        if (themeImage) pieces.push(themeImage);
    }
    if (includeGrid) {
        pieces.push(buildGridSVG(viewBox, includeTheme && getActiveTheme().gridTone === 'light'));
    }

    return svg.replace(/(<svg\b[^>]*>)/, `$1\n${pieces.join('\n')}`);
}

function renderRasterExport(format) {
    const previousMode = exportRenderMode;
    exportRenderMode = {
        grid: exportGridToggle ? exportGridToggle.checked : true,
        theme: exportThemeToggle ? exportThemeToggle.checked : true
    };
    try {
        canvas.renderAll();
        return canvas.toDataURL({ format, multiplier: 1 });
    } finally {
        exportRenderMode = previousMode;
        canvas.requestRenderAll();
    }
}

exportConfirm.addEventListener('click', async () => {
    const formats = selectedFormats();
    if (formats.length === 0) {
        alert('Select at least one export format.');
        return;
    }
    closeExportModal();
    saveButton.disabled = true;
    exportConfirm.disabled = true;
    try {
        const payload = { formats };
        const includeGrid = exportGridToggle ? exportGridToggle.checked : true;
        const includeTheme = exportThemeToggle ? exportThemeToggle.checked : true;
        if (formats.includes('json')) {
            const scene = canvas.toObject();
            scene.theme = includeTheme ? activeThemeId : null;
            payload.scene = scene;
        }
        if (formats.includes('png')) payload.png = renderRasterExport('png');
        if (formats.includes('webp')) payload.webp = renderRasterExport('webp');
        if (formats.includes('svg')) payload.svg = buildExportSVG(includeGrid, includeTheme);
        const response = await fetch('/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error('The host could not save the drawing.');
        alert('Saved to Host.');
    } catch (error) {
        console.error(error);
        alert('Failed to save to Host.');
    } finally {
        saveButton.disabled = false;
        exportConfirm.disabled = false;
    }
});

saveButton.addEventListener('click', openExportModal);

refreshEraserSize();
commitHistory();
