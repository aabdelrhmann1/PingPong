document.addEventListener('DOMContentLoaded', function() {
    const canvas = document.getElementById('rppGameCanvas');
    const ctx = canvas.getContext('2d');
    const startButton = document.getElementById('rppStartButton');
    const player1ScoreEl = document.getElementById('rppPlayer1Score');
    const player2ScoreEl = document.getElementById('rppPlayer2Score');
    const winMessageEl = document.getElementById('rppWinMessage');
    const instructionsEl = document.getElementById('rppInstructions');

    if (document.querySelector('.rpp-game-container')) {
        document.body.classList.add('rpp-active-page');
    }

    const FIELD_WIDTH = 600;
    const FIELD_HEIGHT = 400;
    const PADDLE_WIDTH = 10;
    const PADDLE_HEIGHT = 100;
    const BALL_RADIUS = 7;
    canvas.width = FIELD_WIDTH;
    canvas.height = FIELD_HEIGHT;

    const gameState = {
        paddles: {
            left: { x: 10, y: FIELD_HEIGHT / 2 - PADDLE_HEIGHT / 2, width: PADDLE_WIDTH, height: PADDLE_HEIGHT },
            right: {
                x: FIELD_WIDTH - PADDLE_WIDTH - 10,
                y: FIELD_HEIGHT / 2 - PADDLE_HEIGHT / 2,
                width: PADDLE_WIDTH,
                height: PADDLE_HEIGHT,
            },
        },
        ball: { x: FIELD_WIDTH / 2, y: FIELD_HEIGHT / 2, radius: BALL_RADIUS },
        scores: { left: 0, right: 0 },
    };

    const socket = io();
    const roomName = new URLSearchParams(window.location.search).get('room') || 'room-1';
    const keysPressed = { w: false, s: false };
    let lastDirection = 0;
    let mySide = null;
    let gameRunning = false;


    // draw game environment
    function drawRect(x, y, width, height, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, width, height);
    }

    function drawCircle(x, y, radius, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
    }

    function drawNet() {
        for (let y = 0; y < canvas.height; y += 15) {
            drawRect(canvas.width / 2 - 1, y, 2, 10, '#555');
        }
    }

    function updateScores() {
        player1ScoreEl.textContent = gameState.scores.left;
        player2ScoreEl.textContent = gameState.scores.right;
    }

    function render() {
        drawRect(0, 0, canvas.width, canvas.height, '#000000');
        drawNet();
        drawRect(
            gameState.paddles.left.x,
            gameState.paddles.left.y,
            gameState.paddles.left.width,
            gameState.paddles.left.height,
            '#00ff00',
        );
        drawRect(
            gameState.paddles.right.x,
            gameState.paddles.right.y,
            gameState.paddles.right.width,
            gameState.paddles.right.height,
            '#00ff00',
        );
        drawCircle(gameState.ball.x, gameState.ball.y, gameState.ball.radius, '#ffffff');
    }

    function sendPaddleInput() {
        const direction = (keysPressed.w ? -1 : 0) + (keysPressed.s ? 1 : 0);
        if (direction !== lastDirection && mySide && gameRunning) {
            socket.emit('paddle-input', direction);
            lastDirection = direction;
        }
    }

    document.addEventListener('keydown', (event) => {
        const key = event.key.toLowerCase();
        if (key === 'w' || key === 's') {
            keysPressed[key] = true;
            sendPaddleInput();
        }
    });

    document.addEventListener('keyup', (event) => {
        const key = event.key.toLowerCase();
        if (key === 'w' || key === 's') {
            keysPressed[key] = false;
            sendPaddleInput();
        }
    });

    window.addEventListener('blur', () => {
        keysPressed.w = false;
        keysPressed.s = false;
        if (gameRunning && lastDirection !== 0) {
            socket.emit('paddle-input', 0);
            lastDirection = 0;
        }
    });

    startButton.addEventListener('click', () => {
        if (mySide) {
            socket.emit('restart-game');
        } else {
            socket.emit('join-room', roomName);
        }
        startButton.style.display = 'none';
    });

    socket.on('assigned', (side) => {
        mySide = side;
        instructionsEl.textContent = `You are the ${side} paddle. Waiting...`;
    });

    socket.on('start', () => {
        gameRunning = true;
        lastDirection = 0;
        winMessageEl.style.display = 'none';
        startButton.style.display = 'none';
        instructionsEl.textContent = `You are the ${mySide} paddle.`;
        sendPaddleInput();
    });

    socket.on('game-state', (state) => {
        gameState.paddles = state.paddles;
        gameState.ball = state.ball;
        gameState.scores = state.scores;
        updateScores();
        render();

        if (state.winner) {
            gameRunning = false;
            lastDirection = 0;
            winMessageEl.textContent = state.winner === 'left' ? 'Player 1 Wins!' : 'Player 2 Wins!';
            winMessageEl.style.display = 'block';
            startButton.textContent = 'Restart Game';
            startButton.style.display = 'block';
        }
    });

    socket.on('room-full', () => {
        instructionsEl.textContent = 'Room is full';
        startButton.textContent = 'Try Again';
        startButton.style.display = 'block';
    });

    socket.on('opponent-left', () => {
        gameRunning = false;
        lastDirection = 0;
        instructionsEl.textContent = 'Opponent left. Waiting for another player...';
        startButton.style.display = 'none';
    });

    socket.on('disconnect', () => {
        gameRunning = false;
        mySide = null;
        instructionsEl.textContent = 'Disconnected. Join the room again when reconnected.';
        startButton.textContent = 'Join Again';
        startButton.style.display = 'block';
    });

    render();
    updateScores();
});
