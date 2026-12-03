// select canvas element
const cvs = document.getElementById("box");

// getContext of cvs = methods and properties to draw and do a lot of thing to the cvs
const ctx = cvs.getContext("2d");

// Audio omitted in the portfolio adaptation.
// Ball object
const ball = {
  x: cvs.width / 2,
  y: cvs.height / 2,
  radius: 4,
  velocityX: 5,
  velocityY: 5,
  speed: 7,
  color: "#ddd",
};

// User Paddle
const user = {
  x: 0, // left side of cvs
  y: (cvs.height - 48) / 2, // -100 the height of paddle
  width: 10,
  height: 48,
  score: 0,
  color: "#ddd",
};

// COM Paddle
const com = {
  x: cvs.width - 10, // - width of paddle
  y: (cvs.height - 48) / 2, // -100 the height of paddle
  width: 10,
  height: 48,
  score: 0,
  color: "#aaa",
};

// NET
const net = {
  x: (cvs.width - 2) / 2,
  y: 0,
  height: 10,
  width: 2,
  color: "#555",
};

// draw a rectangle, will be used to draw paddles
function drawRect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// draw circle, will be used to draw the ball
function drawArc(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2, true);
  ctx.closePath();
  ctx.fill();
}

// listening to the mouse
cvs.addEventListener("pointermove", getMousePos);

function getMousePos(evt) {
  let rect = cvs.getBoundingClientRect();

  user.y = Math.max(0, Math.min(cvs.height - user.height, (evt.clientY - rect.top) * cvs.height / rect.height - user.height / 2));
}

// when COM or USER scores, we reset the ball
function resetBall() {
  ball.x = cvs.width / 2;
  ball.y = cvs.height / 2;
  ball.velocityX = -ball.velocityX;
  ball.speed = 7;
}

// draw the net
function drawNet() {
  for (let i = 0; i <= cvs.height; i += 15) {
    drawRect(net.x, net.y + i, net.width, net.height, net.color);
  }
}

// draw text
function drawText(text, x, y) {
  ctx.fillStyle = "#aaa";
  ctx.font = "24px monospace";
  ctx.textAlign = "center";
  ctx.fillText(text, x, y);
}

// collision detection
function collision(b, p) {
  p.top = p.y;
  p.bottom = p.y + p.height;
  p.left = p.x;
  p.right = p.x + p.width;

  b.top = b.y - b.radius;
  b.bottom = b.y + b.radius;
  b.left = b.x - b.radius;
  b.right = b.x + b.radius;

  return (
    p.left < b.right && p.top < b.bottom && p.right > b.left && p.bottom > b.top
  );
}

// update function, the function that does all calculations
function update() {
  // change the score of players, if the ball goes to the left "ball.x<0" computer win, else if "ball.x > cvs.width" the user win
  if (ball.x - ball.radius < 0) {
    com.score++;
    // comScore.play();
    resetBall();
  } else if (ball.x + ball.radius > cvs.width) {
    user.score++;
    // userScore.play();
    resetBall();
  }

  // the ball has a velocity
  ball.x += ball.velocityX;
  ball.y += ball.velocityY;

  // computer plays for itself, and we must be able to beat it
  // simple AI
  com.y += Math.max(-3, Math.min(3, (ball.y - (com.y + com.height / 2)) * 0.1));
  com.y = Math.max(0, Math.min(cvs.height - com.height, com.y));

  // when the ball collides with bottom and top walls we inverse the y velocity.
  if (ball.y - ball.radius < 0 || ball.y + ball.radius > cvs.height) {
    ball.velocityY = -ball.velocityY;

  }

  // we check if the paddle hit the user or the com paddle
  let player = ball.x + ball.radius < cvs.width / 2 ? user : com;

  // if the ball hits a paddle
  if (collision(ball, player)) {
    // play sound

    // we check where the ball hits the paddle
    let collidePoint = ball.y - (player.y + player.height / 2);
    // normalize the value of collidePoint, we need to get numbers between -1 and 1.
    // -player.height/2 < collide Point < player.height/2
    collidePoint = collidePoint / (player.height / 2);

    // when the ball hits the top of a paddle we want the ball, to take a -45degees angle
    // when the ball hits the center of the paddle we want the ball to take a 0degrees angle
    // when the ball hits the bottom of the paddle we want the ball to take a 45degrees
    // Math.PI/4 = 45degrees
    let angleRad = (Math.PI / 4) * collidePoint;

    // change the X and Y velocity direction
    let direction = ball.x + ball.radius < cvs.width / 2 ? 1 : -1;
    ball.velocityX = direction * ball.speed * Math.cos(angleRad);
    ball.velocityY = ball.speed * Math.sin(angleRad);

    // speed up the ball everytime a paddle hits it.
    ball.speed = Math.min(12, ball.speed + 0.1);
    ball.x = direction > 0 ? player.x + player.width + ball.radius : player.x - ball.radius;
  }
}

// render function, the function that does al the drawing
function render() {
  // clear the cvs
  drawRect(0, 0, cvs.width, cvs.height, "#171717");

  // draw the user score to the left
  drawText(user.score, cvs.width / 4, cvs.height / 5);

  // draw the COM score to the right
  drawText(com.score, (3 * cvs.width) / 4, cvs.height / 5);

  // draw the net
  drawNet();

  // draw the user's paddle
  drawRect(user.x, user.y, user.width, user.height, user.color);

  // draw the COM's paddle
  drawRect(com.x, com.y, com.width, com.height, com.color);

  // draw the ball
  drawArc(ball.x, ball.y, ball.radius, ball.color);
}
function game() {
  update();
  render();
}
// number of frames per second
let framePerSecond = 50;

//call the game function 50 times every 1 Sec
let loop = null;
const play = document.getElementById("play");
const keys = new Set();
function pause() { clearInterval(loop); loop = null; keys.clear(); play.textContent = "Play"; play.hidden = false; }
function start() {
  if (loop !== null) return;
  play.hidden = true;
  cvs.focus();
  loop = setInterval(() => {
    if (keys.has("ArrowUp") || keys.has("w")) user.y -= 5;
    if (keys.has("ArrowDown") || keys.has("s")) user.y += 5;
    user.y = Math.max(0, Math.min(cvs.height - user.height, user.y));
    game();
  }, 1000 / framePerSecond);
}
play.addEventListener("click", start);
cvs.addEventListener("pointerdown", e => { start(); getMousePos(e); });
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Escape") { pause(); try { parent.document.getElementById("dino-heading").focus(); } catch (_) {} return; }
  if (["ArrowUp","ArrowDown","w","s"," "].includes(e.key)) {
    e.preventDefault(); keys.add(e.key); if (loop === null) start();
  }
});
document.addEventListener("keyup", e => keys.delete(e.key));
window.addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
window.addEventListener("pagehide", pause);
render();
