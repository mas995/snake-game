(() => {
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');
    const scoreEl = document.getElementById('score');
    const overlay = document.getElementById('overlay');
    const overlayTitle = document.getElementById('overlay-title');
    const overlaySub = document.getElementById('overlay-sub');
    document.getElementById('btn-pause').addEventListener('click', () => togglePause());
    document.getElementById('btn-restart').addEventListener('click', () => restart());
    const toggleBtn = document.getElementById('btn-toggle-obstacles');
    if (toggleBtn) toggleBtn.addEventListener('click', () => toggleObstacles());
    const settingsBtn = document.getElementById('btn-settings');
    const settingsPanel = document.getElementById('settings');
    if (settingsBtn && settingsPanel) {
        settingsBtn.addEventListener('click', () => {
            const isHidden = settingsPanel.hasAttribute('hidden');
            if (isHidden) settingsPanel.removeAttribute('hidden');
            else settingsPanel.setAttribute('hidden', '');
            settingsBtn.setAttribute('aria-expanded', String(isHidden));
        });
        // Close settings when clicking outside
        document.addEventListener('click', (e) => {
            const target = e.target;
            if (!settingsPanel.hasAttribute('hidden')) {
                if (!settingsPanel.contains(target) && target !== settingsBtn) {
                    settingsPanel.setAttribute('hidden', '');
                    settingsBtn.setAttribute('aria-expanded', 'false');
                }
            }
        });
        // Close on Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !settingsPanel.hasAttribute('hidden')) {
                settingsPanel.setAttribute('hidden', '');
                settingsBtn.setAttribute('aria-expanded', 'false');
            }
        });
    }
    const patternSelect = document.getElementById('patternSelect');
    const difficultyRange = document.getElementById('difficultyRange');
    const difficultyValue = document.getElementById('difficultyValue');

    // HiDPI/retina scaling
    const DPR = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);
    const VIEW_SIZE = 560; // css pixels
    canvas.style.width = VIEW_SIZE + 'px';
    canvas.style.height = VIEW_SIZE + 'px';
    canvas.width = Math.floor(VIEW_SIZE * DPR);
    canvas.height = Math.floor(VIEW_SIZE * DPR);
    ctx.scale(DPR, DPR);

    // Game config
    const COLS = 28;
    const ROWS = 28;
    const TILE = VIEW_SIZE / COLS; // square tiles
    const BASE_SPEED = 8; // cells per second
    const OBSTACLE_BASE = 10; // base number of random obstacles (scaled by difficulty)
    let speed = BASE_SPEED;
    let pattern = (patternSelect && patternSelect.value) || 'random';
    let difficulty = (difficultyRange && parseInt(difficultyRange.value, 10)) || 3;

    // State
    let snake, dir, nextDir, food, obstacles, score, playing, paused, dead;

    function init() {
        snake = [{ x: 8, y: 14 }, { x: 7, y: 14 }, { x: 6, y: 14 }];
        dir = { x: 1, y: 0 };
        nextDir = { x: 1, y: 0 };
        score = 0;
        speed = computeSpeed(difficulty);
        playing = true;
        paused = false;
        dead = false;
        scoreEl.textContent = score;
        obstacles = [];
        regenerateObstacles();
        placeFood();
        hideOverlay();
    }

    function placeFood() {
        const start = snake[0];
        // Try random placements first
        for (let tries = 0; tries < 1000; tries++) {
            const fx = Math.floor(Math.random() * COLS);
            const fy = Math.floor(Math.random() * ROWS);
            if (isBlocked(fx, fy)) continue;
            if (isReachable(start, { x: fx, y: fy })) {
                food = { x: fx, y: fy };
                return;
            }
        }
        // Fallback: deterministic scan for any reachable empty cell
        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                if (isBlocked(x, y)) continue;
                if (isReachable(start, { x, y })) {
                    food = { x, y };
                    return;
                }
            }
        }
        // No reachable spots left: player wins
        youWin();
    }

    function isBlocked(x, y) {
        if (snake.some(s => s.x === x && s.y === y)) return true;
        if (obstacles && obstacles.some(o => o.x === x && o.y === y)) return true;
        return false;
    }

    function isReachable(start, target) {
        if (start.x === target.x && start.y === target.y) return true;
        const seen = new Set();
        const q = [{ x: start.x, y: start.y }];
        const key = (x, y) => `${x},${y}`;
        seen.add(key(start.x, start.y));
        while (q.length) {
            const cur = q.shift();
            // 4-neighbors with wrap-around
            const neigh = [
                { x: (cur.x - 1 + COLS) % COLS, y: cur.y },
                { x: (cur.x + 1) % COLS, y: cur.y },
                { x: cur.x, y: (cur.y - 1 + ROWS) % ROWS },
                { x: cur.x, y: (cur.y + 1) % ROWS },
            ];
            for (const n of neigh) {
                const k = key(n.x, n.y);
                if (seen.has(k)) continue;
                // Obstacles block; allow passing through snake body for reachability
                if (obstacles && obstacles.some(o => o.x === n.x && o.y === n.y)) continue;
                if (n.x === target.x && n.y === target.y) return true;
                seen.add(k);
                q.push(n);
            }
        }
        return false;
    }

    function youWin() {
        playing = false; dead = false; paused = false;
        showOverlay('You Win!', 'Space to restart');
    }

    function generateObstaclesRandom(count) {
        obstacles = [];
        const occupied = new Set(snake.map(s => `${s.x},${s.y}`));
        if (food) occupied.add(`${food.x},${food.y}`);
        let attempts = 0;
        while (obstacles.length < count && attempts < 5000) {
            attempts++;
            const x = Math.floor(Math.random() * COLS);
            const y = Math.floor(Math.random() * ROWS);
            const key = `${x},${y}`;
            if (!occupied.has(key)) {
                occupied.add(key);
                obstacles.push({ x, y });
            }
        }
    }

    function regenerateObstacles() {
        if (pattern === 'none') { obstacles = []; return; }
        if (pattern === 'random') { generateObstaclesRandom(getObstacleCountByDifficulty(difficulty)); return; }
        obstacles = [];
        const isOnSnake = (x, y) => snake.some(s => s.x === x && s.y === y);
        const add = (x, y) => { if (!isOnSnake(x, y) && (!food || !(food.x === x && food.y === y))) obstacles.push({ x, y }); };
        if (pattern === 'border-box') {
            for (let x = 0; x < COLS; x++) { add(x, 0); add(x, ROWS - 1); }
            for (let y = 0; y < ROWS; y++) { add(0, y); add(COLS - 1, y); }
            return;
        }
        if (pattern === 'cross') {
            const midX = Math.floor(COLS / 2);
            const midY = Math.floor(ROWS / 2);
            for (let y = 0; y < ROWS; y++) add(midX, y);
            for (let x = 0; x < COLS; x++) add(x, midY);
            // small start gap near the snake start
            const gap = [{ x: 8, y: midY }, { x: 7, y: midY }, { x: 6, y: midY }, { x: midX, y: 14 }];
            obstacles = obstacles.filter(o => !gap.some(g => g.x === o.x && g.y === o.y));
            return;
        }
        if (pattern === 'maze-grid') {
            for (let x = 2; x < COLS - 2; x += 4) {
                const hole = (x * 3) % ROWS;
                for (let y = 1; y < ROWS - 1; y++) if (y !== hole) add(x, y);
            }
            for (let y = 2; y < ROWS - 2; y += 4) {
                const hole = (y * 5) % COLS;
                for (let x = 1; x < COLS - 1; x++) if (x !== hole) add(x, y);
            }
            // clear a start zone around the initial snake
            const startZone = new Set(['6,14', '7,14', '8,14', '9,14', '10,14', '8,13', '8,15']);
            obstacles = obstacles.filter(o => !startZone.has(`${o.x},${o.y}`));
            return;
        }
    }

    function computeSpeed(level) {
        return BASE_SPEED + (Math.max(1, Math.min(10, level)) - 1) * 0.8;
    }
    function getObstacleCountByDifficulty(level) {
        return OBSTACLE_BASE + (Math.max(1, Math.min(10, level)) - 1) * 5;
    }

    function equal(a, b) { return a.x === b.x && a.y === b.y; }

    function isOpposite(a, b) { return a.x === -b.x && a.y === -b.y; }

    function update(dt) {
        if (!playing || paused) return;

        // Move snake at fixed steps based on speed
        stepAccumulator += dt;
        const stepTime = 1000 / speed; // ms per cell
        while (stepAccumulator >= stepTime) {
            stepAccumulator -= stepTime;
            // Apply queued direction if not reversing
            if (!isOpposite(nextDir, dir)) dir = nextDir;

            // Compute next head and apply wrap-around
            let head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
            head.x = (head.x + COLS) % COLS;
            head.y = (head.y + ROWS) % ROWS;

            const willEat = equal(head, food);

            // Collisions: obstacle
            if (obstacles && obstacles.some(o => o.x === head.x && o.y === head.y)) {
                return gameOver();
            }

            // Self-collision check: ignore tail if it will move this step
            if (hitsSelf(head, !willEat)) {
                return gameOver();
            }

            snake.unshift(head);
            if (willEat) {
                score += 1;
                scoreEl.textContent = score;
                // Slightly increase speed every few foods
                if (score % 4 === 0) speed = Math.min(speed + 1, 20);
                placeFood();
            } else {
                snake.pop();
            }
        }
    }

    function hitsSelf(head, ignoreTail) {
        const limit = snake.length - (ignoreTail ? 1 : 0);
        for (let i = 0; i < limit; i++) {
            if (snake[i].x === head.x && snake[i].y === head.y) return true;
        }
        return false;
    }

    function drawGrid() {
        ctx.strokeStyle = 'var(--grid)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= COLS; x++) {
            ctx.moveTo(0.5 + x * TILE, 0);
            ctx.lineTo(0.5 + x * TILE, VIEW_SIZE);
        }
        for (let y = 0; y <= ROWS; y++) {
            ctx.moveTo(0, 0.5 + y * TILE);
            ctx.lineTo(VIEW_SIZE, 0.5 + y * TILE);
        }
        ctx.stroke();
    }

    function drawRect(x, y, color) {
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x * TILE) + 1, Math.round(y * TILE) + 1, Math.ceil(TILE) - 2, Math.ceil(TILE) - 2);
    }

    function render() {
        // Clear
        ctx.clearRect(0, 0, VIEW_SIZE, VIEW_SIZE);

        // Grid
        drawGrid();

        // Obstacles
        if (obstacles && obstacles.length) {
            const c = getCss('--obstacle');
            for (let i = 0; i < obstacles.length; i++) {
                const o = obstacles[i];
                drawRect(o.x, o.y, c);
            }
        }

        // Food
        drawRect(food.x, food.y, getCss('--food'));

        // Snake
        for (let i = snake.length - 1; i >= 0; i--) {
            const s = snake[i];
            const color = i === 0 ? getCss('--snake-head') : getCss('--snake');
            drawRect(s.x, s.y, color);
        }
    }

    function getCss(varName) {
        return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
    }

    function showOverlay(title, sub) {
        overlay.hidden = false;
        overlayTitle.textContent = title;
        overlaySub.textContent = sub;
    }
    function hideOverlay() { overlay.hidden = true; }

    function togglePause() {
        if (!playing || dead) return;
        paused = !paused;
        if (paused) showOverlay('Paused', 'Press P to continue'); else hideOverlay();
    }

    function gameOver() {
        playing = false; dead = true; paused = false;
        showOverlay('Game Over', 'Space to restart');
    }

    function restart() { init(); }

    // Input
    const KEY_MAP = {
        ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
        w: { x: 0, y: -1 }, s: { x: 0, y: 1 }, a: { x: -1, y: 0 }, d: { x: 1, y: 0 },
        W: { x: 0, y: -1 }, S: { x: 0, y: 1 }, A: { x: -1, y: 0 }, D: { x: 1, y: 0 },
    };
    window.addEventListener('keydown', (e) => {
        if (e.key.startsWith('Arrow')) e.preventDefault();
        if (e.key === ' ' || e.code === 'Space') {
            e.preventDefault();
            if (dead) restart(); else togglePause();
            return;
        }
        if (e.key === 'p' || e.key === 'P') { togglePause(); return; }
        if (e.key === 'o' || e.key === 'O') { toggleObstacles(); return; }
        const nd = KEY_MAP[e.key];
        if (nd) {
            // Queue next direction; prevent instant reversal by checking current dir
            if (!isOpposite(nd, dir)) nextDir = nd;
        }
    }, { passive: false });

    function toggleObstacles() {
        if (obstacles && obstacles.length) {
            obstacles = [];
        } else {
            regenerateObstacles();
            if (food && obstacles.some(o => o.x === food.x && o.y === food.y)) placeFood();
        }
    }

    // Settings listeners
    if (difficultyRange && difficultyValue) {
        difficultyValue.textContent = String(difficulty);
        difficultyRange.addEventListener('input', () => {
            difficulty = parseInt(difficultyRange.value, 10) || 1;
            difficultyValue.textContent = String(difficulty);
            speed = computeSpeed(difficulty);
        });
        difficultyRange.addEventListener('change', () => {
            if (pattern === 'random' && obstacles && obstacles.length) {
                regenerateObstacles();
                if (food && obstacles.some(o => o.x === food.x && o.y === food.y)) placeFood();
            }
        });
    }
    if (patternSelect) {
        patternSelect.addEventListener('change', () => {
            pattern = patternSelect.value || 'none';
            regenerateObstacles();
            if (food && obstacles.some(o => o.x === food.x && o.y === food.y)) placeFood();
        });
    }

    // Main loop with fixed-step update
    let last = 0;
    let stepAccumulator = 0;
    function frame(ts) {
        if (!last) last = ts;
        const dt = ts - last;
        last = ts;
        update(dt);
        render();
        requestAnimationFrame(frame);
    }

    // Start
    init();
    requestAnimationFrame(frame);
})();
