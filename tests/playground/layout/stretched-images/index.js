import { createLayout, utils, stagger } from 'animejs';

const $photos = /** @type {HTMLElement} */(document.getElementById('photos'));
const $buttons = utils.$('#controls button');

const colors = [
  'red', 'corail', 'orange', 'yellow',
  'citrus', 'lime', 'green', 'emerald',
  'turquoise', 'cyan', 'sky', 'indigo',
];

const rootStyle = getComputedStyle(document.documentElement);
const $canvas = document.createElement('canvas');
$canvas.width = 300;
$canvas.height = 200;
const ctx = $canvas.getContext('2d');

// Circles and a square grid show the stretch: they become ellipses and rectangles
for (let i = 0; i < colors.length; i++) {
  const color = level => rootStyle.getPropertyValue(`--${colors[i]}-${level}`);
  ctx.fillStyle = color(5);
  ctx.fillRect(0, 0, 300, 200);
  ctx.strokeStyle = color(4);
  ctx.lineWidth = 2;
  for (let x = 25; x < 300; x += 25) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 200);
    ctx.stroke();
  }
  for (let y = 25; y < 200; y += 25) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(300, y);
    ctx.stroke();
  }
  ctx.strokeStyle = color(1);
  ctx.lineWidth = 6;
  for (let r = 20; r < 100; r += 20) {
    ctx.beginPath();
    ctx.arc(150, 100, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = color(1);
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText(`${i + 1}`, 14, 40);
  const $photo = document.createElement('img');
  $photo.className = 'photo';
  $photo.alt = '';
  $photo.src = $canvas.toDataURL();
  $photos.appendChild($photo);
}

const layout = createLayout($photos, {
  id: 'Stretched images layout',
  duration: 750,
  ease: 'inOutExpo',
});

let currentCols = 4;

$buttons.forEach($btn => {
  $btn.onclick = () => {
    const newCols = +$btn.dataset.cols;
    const reversed = newCols < currentCols;
    currentCols = newCols;
    layout.update(() => {
      $buttons.forEach($b => $b.classList.remove('is-active'));
      $btn.classList.add('is-active');
      $photos.style.setProperty('--cols', String(newCols));
    }, {
      id: 'Stretched images columns switch',
      delay: stagger([0, 300], { reversed }),
    });
  };
});
