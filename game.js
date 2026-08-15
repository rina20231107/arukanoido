const canvas=document.getElementById("gameCanvas");
const ctx=canvas.getContext("2d");

const WIDTH=600, HEIGHT=800;
const PADDLE_WIDTH=120, PADDLE_HEIGHT=18, PADDLE_Y=HEIGHT-60;
const BALL_SIZE=16, BASE_SPEED_X=5, BASE_SPEED_Y=-5;
const SPEED_LEVELS=[1.0,1.5,2.0,2.5,3.0];
const PADDLE_COLORS=["#ffffff","#ffd0d0","#ff9090","#ff4848","#ff0000"];
const BLOCK_ROWS=7, BLOCK_COLS=4, BLOCK_WIDTH=128, BLOCK_HEIGHT=68, BLOCK_GAP=5, BLOCK_START_Y=15;
const INITIAL_LIVES=3;
const backgroundFiles=["background1.png","background2.png","background3.png","background4.png","background5.png"];

let backgroundImage=new Image();

const soundBreak=new Audio("sounds/break.mp3");
const soundPaddle=new Audio("sounds/paddle.mp3");
const soundClear=new Audio("sounds/clear.mp3");
const soundGameover=new Audio("sounds/gameover.mp3");

const scoreText=document.getElementById("score");
const speedText=document.getElementById("speed");
const lifeText=document.getElementById("life");
const restartButton=document.getElementById("restartButton");

let paddle,ball,blocks=[];
let score=0,lives=INITIAL_LIVES,speedLevel=0;
let running=false,gameOver=false,animationId=null,message="";
let clearing=false,fadeMode=null,fadeAlpha=0,fadeHoldStart=0;

function playSound(audio){audio.pause();audio.currentTime=0;audio.play().catch(()=>{});}

function loadRandomBackground(){
  const filename=backgroundFiles[Math.floor(Math.random()*backgroundFiles.length)];
  backgroundImage=new Image();
  backgroundImage.src=filename;
  backgroundImage.onload=()=>{if(!running&&!clearing) draw();};
}

function newGame(){
  if(animationId!==null){cancelAnimationFrame(animationId);animationId=null;}
  loadRandomBackground();
  score=0;lives=INITIAL_LIVES;speedLevel=0;
  running=false;gameOver=false;clearing=false;fadeMode=null;fadeAlpha=0;
  message="クリックしてスタート";
  paddle={x:WIDTH/2-PADDLE_WIDTH/2,y:PADDLE_Y,width:PADDLE_WIDTH,height:PADDLE_HEIGHT};
  resetBall();createBlocks();updateInfo();draw();
}

function resetBall(){
  const m=SPEED_LEVELS[speedLevel];
  ball={x:paddle.x+paddle.width/2-BALL_SIZE/2,y:paddle.y-BALL_SIZE-4,size:BALL_SIZE,dx:BASE_SPEED_X*m,dy:BASE_SPEED_Y*m};
}

function createBlocks(){
  blocks=[];
  const colors=["#ff5252","#ff9800","#ffeb3b","#66bb6a","#29b6f6","#ab47bc","#ec407a"];
  const totalWidth=BLOCK_COLS*BLOCK_WIDTH+(BLOCK_COLS-1)*BLOCK_GAP;
  const startX=(WIDTH-totalWidth)/2;
  for(let row=0;row<BLOCK_ROWS;row++){
    for(let col=0;col<BLOCK_COLS;col++){
      blocks.push({x:startX+col*(BLOCK_WIDTH+BLOCK_GAP),y:BLOCK_START_Y+row*(BLOCK_HEIGHT+BLOCK_GAP),width:BLOCK_WIDTH,height:BLOCK_HEIGHT,color:colors[row%colors.length],alive:true});
    }
  }
}

function updateInfo(){
  scoreText.textContent=`SCORE : ${score}`;
  lifeText.textContent=`LIFE : ${lives}`;
  speedText.textContent=`SPEED : ×${SPEED_LEVELS[speedLevel]}`;
}

function increaseSpeed(){
  const oldM=SPEED_LEVELS[speedLevel];
  speedLevel=(speedLevel+1)%SPEED_LEVELS.length;
  const newM=SPEED_LEVELS[speedLevel];
  const ratio=newM/oldM;
  ball.dx*=ratio;ball.dy*=ratio;
  updateInfo();
}

function setPaddleFromClientX(clientX){
  if(gameOver||clearing)return;
  const rect=canvas.getBoundingClientRect();
  const scaleX=WIDTH/rect.width;
  let x=(clientX-rect.left)*scaleX;
  paddle.x=x-paddle.width/2;
  if(paddle.x<0)paddle.x=0;
  if(paddle.x+paddle.width>WIDTH)paddle.x=WIDTH-paddle.width;
  if(!running){
    ball.x=paddle.x+paddle.width/2-ball.size/2;
    draw();
  }
}

canvas.addEventListener("mousemove",e=>setPaddleFromClientX(e.clientX));

canvas.addEventListener("touchmove",e=>{
  e.preventDefault();
  const t=e.touches[0];
  if(t)setPaddleFromClientX(t.clientX);
},{passive:false});

function startGameBall(){
  if(gameOver||clearing)return;
  if(!running){running=true;message="";gameLoop();}
}

canvas.addEventListener("click",startGameBall);
canvas.addEventListener("touchstart",e=>{
  e.preventDefault();
  const t=e.touches[0];
  if(t)setPaddleFromClientX(t.clientX);
  startGameBall();
},{passive:false});

function gameLoop(){
  if(gameOver||clearing)return;
  update();draw();
  if(running)animationId=requestAnimationFrame(gameLoop);
}

function update(){
  if(!running)return;
  ball.x+=ball.dx;ball.y+=ball.dy;

  if(ball.x<=0){ball.x=0;ball.dx=Math.abs(ball.dx);}
  if(ball.x+ball.size>=WIDTH){ball.x=WIDTH-ball.size;ball.dx=-Math.abs(ball.dx);}
  if(ball.y<=0){ball.y=0;ball.dy=Math.abs(ball.dy);}

  if(ball.dy>0&&collision(ball.x,ball.y,ball.size,ball.size,paddle.x,paddle.y,paddle.width,paddle.height)){
    playSound(soundPaddle);
    ball.y=paddle.y-ball.size;
    ball.dy=-Math.abs(ball.dy);
    const paddleCenter=paddle.x+paddle.width/2;
    const ballCenter=ball.x+ball.size/2;
    const ratio=(ballCenter-paddleCenter)/(paddle.width/2);
    const m=SPEED_LEVELS[speedLevel];
    ball.dx=ratio*8*m;
    const minimum=2*m;
    if(Math.abs(ball.dx)<minimum)ball.dx=ball.dx>=0?minimum:-minimum;
  }

  for(const block of blocks){
    if(!block.alive)continue;
    if(collision(ball.x,ball.y,ball.size,ball.size,block.x,block.y,block.width,block.height)){
      block.alive=false;
      playSound(soundBreak);
      ball.dy*=-1;
      score+=100;
      increaseSpeed();
      break;
    }
  }

  if(blocks.every(b=>!b.alive)){startClearEffect();return;}
  if(ball.y>HEIGHT)loseBall();
}

function collision(ax,ay,aw,ah,bx,by,bw,bh){
  return ax<bx+bw&&ax+aw>bx&&ay<by+bh&&ay+ah>by;
}

function loseBall(){
  running=false;
  lives--;
  updateInfo();
  if(lives<=0){
    gameOver=true;message="GAME OVER";playSound(soundGameover);draw();return;
  }
  resetBall();message="クリックして再開";draw();
}

function startClearEffect(){
  running=false;clearing=true;playSound(soundClear);
  fadeMode="toBlack";fadeAlpha=0;
  requestAnimationFrame(clearAnimation);
}

function clearAnimation(timestamp){
  drawBackgroundOnly();
  if(fadeMode==="toBlack"){
    fadeAlpha+=0.02;
    if(fadeAlpha>=1){fadeAlpha=1;fadeMode="hold";fadeHoldStart=timestamp;}
  }else if(fadeMode==="hold"){
    fadeAlpha=1;
    if(timestamp-fadeHoldStart>=500)fadeMode="fromBlack";
  }else if(fadeMode==="fromBlack"){
    fadeAlpha-=0.02;
    if(fadeAlpha<=0){fadeAlpha=0;fadeMode="finished";}
  }

  ctx.fillStyle=`rgba(0,0,0,${fadeAlpha})`;
  ctx.fillRect(0,0,WIDTH,HEIGHT);

  if(fadeMode==="finished"){
    clearing=false;gameOver=true;drawBackgroundOnly();
    ctx.font="bold 38px Arial";ctx.textAlign="center";ctx.fillStyle="white";
    ctx.strokeStyle="black";ctx.lineWidth=5;
    ctx.strokeText("GAME CLEAR!",WIDTH/2,HEIGHT-70);
    ctx.fillText("GAME CLEAR!",WIDTH/2,HEIGHT-70);
    return;
  }
  requestAnimationFrame(clearAnimation);
}

function draw(){
  drawBackground();

  for(const block of blocks){
    if(!block.alive)continue;
    ctx.fillStyle=block.color;
    ctx.fillRect(block.x,block.y,block.width,block.height);
    ctx.strokeStyle="white";ctx.lineWidth=2;
    ctx.strokeRect(block.x,block.y,block.width,block.height);
  }

  ctx.fillStyle=PADDLE_COLORS[speedLevel];
  ctx.fillRect(paddle.x,paddle.y,paddle.width,paddle.height);

  ctx.beginPath();
  ctx.arc(ball.x+ball.size/2,ball.y+ball.size/2,ball.size/2,0,Math.PI*2);
  ctx.fillStyle="white";ctx.fill();

  if(message){
    ctx.font="bold 30px Arial";ctx.textAlign="center";ctx.fillStyle="white";
    ctx.strokeStyle="black";ctx.lineWidth=5;
    ctx.strokeText(message,WIDTH/2,650);
    ctx.fillText(message,WIDTH/2,650);
  }
}

function drawBackground(){
  ctx.clearRect(0,0,WIDTH,HEIGHT);
  if(backgroundImage.complete&&backgroundImage.naturalWidth>0){
    ctx.drawImage(backgroundImage,0,0,WIDTH,HEIGHT);
  }else{
    ctx.fillStyle="#111";ctx.fillRect(0,0,WIDTH,HEIGHT);
  }
}

function drawBackgroundOnly(){drawBackground();}

restartButton.addEventListener("click",newGame);
newGame();
