import express from 'express'
import { createServer } from 'node:http'
import { clearInterval, setInterval } from 'node:timers'
import { Server, type Socket } from 'socket.io'
import roomsRouter, { rooms, type RoomGameState, type RoomState } from './src/rooms/rooms.ts'
import { advanceBall, type BallState } from './game/ball.ts'

const app = express()
app.use(express.json());
app.use(express.static('public'))
app.use('/rooms', roomsRouter)

const server = createServer(app)
const io = new Server(server)

const FIELD_WIDTH = 600
const FIELD_HEIGHT = 400
const PADDLE_WIDTH = 10
const PADDLE_HEIGHT = 100
const PADDLE_SPEED = 8
const BALL_RADIUS = 7
const WINNING_SCORE = 5
const TICK_INTERVAL = 1000 / 60

const gameTimers = new Map<string, ReturnType<typeof setInterval>>()

function createBall(): BallState {
  let speedY = Math.random() * 6 - 3
  if (Math.abs(speedY) < 2) speedY = speedY < 0 ? -2 : 2

  return {
    x: FIELD_WIDTH / 2,
    y: FIELD_HEIGHT / 2,
    radius: BALL_RADIUS,
    speedX: (Math.random() > 0.5 ? 1 : -1) * 5,
    speedY,
  }
}

function createGameState(): RoomGameState {
  return {
    paddles: {
      left: { x: 10, y: FIELD_HEIGHT / 2 - PADDLE_HEIGHT / 2, width: PADDLE_WIDTH, height: PADDLE_HEIGHT },
      right: {
        x: FIELD_WIDTH - PADDLE_WIDTH - 10,
        y: FIELD_HEIGHT / 2 - PADDLE_HEIGHT / 2,
        width: PADDLE_WIDTH,
        height: PADDLE_HEIGHT,
      },
    },
    ball: createBall(),
    scores: { left: 0, right: 0 },
    inputs: { left: 0, right: 0 },
    running: true,
    winner: null,
  }
}

function stopGame(roomName: string) {
  const timer = gameTimers.get(roomName)
  if (timer) {
    clearInterval(timer)
    gameTimers.delete(roomName)
  }

  const room = rooms.get(roomName)
  if (room?.game) room.game.running = false
}

function broadcastGameState(roomName: string, game: RoomGameState) {
  io.to(roomName).emit('game-state', {
    paddles: {
      left: { ...game.paddles.left },
      right: { ...game.paddles.right },
    },
    ball: { ...game.ball },
    scores: { ...game.scores },
    running: game.running,
    winner: game.winner,
  })
}

function tickRoom(roomName: string) {
  const game = rooms.get(roomName)?.game
  if (!game?.running) {
    stopGame(roomName)
    return
  }

  for (const side of ['left', 'right'] as const) {
    const paddle = game.paddles[side]
    paddle.y = Math.max(
      0,
      Math.min(FIELD_HEIGHT - paddle.height, paddle.y + game.inputs[side] * PADDLE_SPEED),
    )
  }

  const result = advanceBall(
    game.ball,
    game.paddles.left,
    game.paddles.right,
    FIELD_WIDTH,
    FIELD_HEIGHT,
  )
  game.ball = result.ball

  if (result.scoredBy) {
    game.scores[result.scoredBy]++
    game.ball = createBall()
    if (game.scores[result.scoredBy] >= WINNING_SCORE) {
      game.winner = result.scoredBy
      game.running = false
    }
  }

  broadcastGameState(roomName, game)
  if (!game.running) stopGame(roomName)
}

function startRoomGame(roomName: string, room: RoomState) {
  stopGame(roomName)
  room.game = createGameState()
  io.to(roomName).emit('start')
  broadcastGameState(roomName, room.game)
  gameTimers.set(roomName, setInterval(() => tickRoom(roomName), TICK_INTERVAL))
}

function removeFromRoom(socket: Socket) {
  const roomName = socket.data.room
  if (!roomName) return

  const room = rooms.get(roomName)
  if (room) {
    stopGame(roomName)
    room.game = null
    room.sockets.delete(socket.id)
    room.sides.delete(socket.data.side)
    if (room.sockets.size === 0) rooms.delete(roomName)
  }

  socket.data.room = null
  socket.data.side = null
}

io.on('connection', (socket) => {

  socket.on("join-room", (roomName) => {
    if (typeof roomName !== 'string' || !roomName.trim()) return
    if (socket.data.room) return

    const room = rooms.get(roomName) || { sockets: new Set(), sides: new Set(), game: null }
    if (room.sockets.size >= 2) return socket.emit('room-full')

    const side = room.sides.has('left') ? 'right' : 'left'
    room.sockets.add(socket.id)
    room.sides.add(side)
    rooms.set(roomName, room)

    socket.data.room = roomName
    socket.data.side = side
    socket.join(roomName)
    socket.emit('assigned', side)

    if (room.sockets.size === 2) startRoomGame(roomName, room)
  })

  socket.on('paddle-input', (direction: unknown) => {
    const roomName = socket.data.room
    const side = socket.data.side as 'left' | 'right' | undefined
    if (typeof roomName !== 'string' || !side) return
    if (direction !== -1 && direction !== 0 && direction !== 1) return

    const game = rooms.get(roomName)?.game
    if (!game?.running) return
    game.inputs[side] = direction
  })

  socket.on('restart-game', () => {
    const roomName = socket.data.room
    if (typeof roomName !== 'string') return

    const room = rooms.get(roomName)
    if (room?.sockets.size === 2 && room.game?.winner) {
      startRoomGame(roomName, room)
    }
  })

  socket.on("leave-room", (roomName) => {
    if (socket.data.room !== roomName) return

    socket.to(roomName).emit('opponent-left')
    socket.leave(roomName)
    removeFromRoom(socket)
  });

  socket.on('disconnecting', () => {
    const roomName = socket.data.room
    if (roomName) socket.to(roomName).emit('opponent-left')
    removeFromRoom(socket)
  });
});



server.listen(3000, ()=>{
    console.log('server is running on port 3000')
})
