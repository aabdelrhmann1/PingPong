export interface PaddleState {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface BallState {
    x: number;
    y: number;
    radius: number;
    speedX: number;
    speedY: number;
}

export type ScoringSide = 'left' | 'right';

export function advanceBall(
    ball: BallState,
    leftPaddle: PaddleState,
    rightPaddle: PaddleState,
    width: number,
    height: number,
): { ball: BallState; scoredBy: ScoringSide | null } {
    let x = ball.x + ball.speedX;
    let y = ball.y + ball.speedY;
    let speedX = ball.speedX;
    let speedY = ball.speedY;

    if (y - ball.radius < 0 || y + ball.radius > height) {
        speedY = -speedY;
    }

    if (
        x - ball.radius < leftPaddle.x + leftPaddle.width &&
        x + ball.radius > leftPaddle.x &&
        y + ball.radius > leftPaddle.y &&
        y - ball.radius < leftPaddle.y + leftPaddle.height
    ) {
        speedX = -speedX * 1.05;
        speedY = (y - (leftPaddle.y + leftPaddle.height / 2)) * 0.15;
    }

    if (
        x + ball.radius > rightPaddle.x &&
        x - ball.radius < rightPaddle.x + rightPaddle.width &&
        y + ball.radius > rightPaddle.y &&
        y - ball.radius < rightPaddle.y + rightPaddle.height
    ) {
        speedX = -speedX * 1.05;
        speedY = (y - (rightPaddle.y + rightPaddle.height / 2)) * 0.15;
    }

    let scoredBy: ScoringSide | null = null;
    if (x - ball.radius < 0) {
        scoredBy = 'right';
    } else if (x + ball.radius > width) {
        scoredBy = 'left';
    }

    return {
        ball: { ...ball, x, y, speedX, speedY },
        scoredBy,
    };
}
