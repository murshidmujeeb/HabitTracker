// Shareable images (a reward, or the weekly recap), drawn on a canvas in the app's look.
// On phones they open the share sheet; elsewhere the image is saved instead.
import { REWARD_ART } from './rewardArt';
import type { Reward } from '../lib/rewards';

const W = 1080;
const H = 1350;
const FONT = "'Plus Jakarta Sans Variable', system-ui, sans-serif";
const LIME = '#c8f55a';
const TEXT = '#f2f5ec';
const MUTED = 'rgba(242, 245, 236, 0.62)';

const loadImage = async (src: string) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
};

const setup = async () => {
  await Promise.all([800, 700, 600].map(weight => document.fonts.load(`${weight} 40px ${FONT}`)));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#070806';
  g.fillRect(0, 0, W, H);
  // A faint wash of lime from the top, like the app's background.
  const glow = g.createRadialGradient(W * 0.2, -80, 40, W * 0.2, -80, 900);
  glow.addColorStop(0, 'rgba(200, 245, 90, 0.16)');
  glow.addColorStop(1, 'rgba(200, 245, 90, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  return { canvas, g };
};

/** Text wrapped to a width, centered on x; returns the y below the last line. */
const wrap = (g: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, lineHeight: number) => {
  const words = text.split(' ');
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > width && line) {
      g.fillText(line, x, y);
      y += lineHeight;
      line = word;
    } else line = next;
  }
  if (line) g.fillText(line, x, y);
  return y + lineHeight;
};

const brand = (g: CanvasRenderingContext2D) => {
  g.fillStyle = LIME;
  g.beginPath();
  g.roundRect(W / 2 - 150, 86, 56, 56, 16);
  g.fill();
  g.strokeStyle = '#10140a';
  g.lineWidth = 7;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(W / 2 - 136, 115);
  g.lineTo(W / 2 - 126, 125);
  g.lineTo(W / 2 - 107, 104);
  g.stroke();
  g.fillStyle = TEXT;
  g.font = `800 40px ${FONT}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText('Habits', W / 2 - 76, 116);
  g.textBaseline = 'alphabetic';
  g.textAlign = 'center';
};

export const rewardCard = async (reward: Reward, owner: string, collected: number, total: number) => {
  const { canvas, g } = await setup();
  brand(g);
  const art = await loadImage(REWARD_ART[reward.id]);
  g.drawImage(art, (W - 560) / 2, 190, 560, 560);
  g.textAlign = 'center';
  g.fillStyle = LIME;
  g.font = `700 30px ${FONT}`;
  g.fillText('NEW REWARD', W / 2, 820);
  g.fillStyle = TEXT;
  g.font = `800 92px ${FONT}`;
  g.fillText(reward.title, W / 2, 920);
  g.fillStyle = MUTED;
  g.font = `600 38px ${FONT}`;
  wrap(g, reward.text, W / 2, 1000, 820, 54);
  g.font = `600 30px ${FONT}`;
  g.fillText(`${owner ? `${owner}’s` : 'My'} collection · ${collected} of ${total}`, W / 2, 1262);
  return canvas;
};

export interface RecapCardData {
  range: string;
  rate: number;
  checkIns: number;
  bestDay: string | null;
  strongest: string | null;
  pictures: string[];
}

export const recapCard = async (recap: RecapCardData, owner: string) => {
  const { canvas, g } = await setup();
  brand(g);
  g.textAlign = 'center';
  g.fillStyle = LIME;
  g.font = `700 30px ${FONT}`;
  g.fillText(`${owner ? `${owner.toUpperCase()}’S` : 'MY'} WEEK`, W / 2, 250);
  g.fillStyle = MUTED;
  g.font = `600 36px ${FONT}`;
  g.fillText(recap.range, W / 2, 304);
  g.fillStyle = TEXT;
  g.font = `800 300px ${FONT}`;
  g.fillText(`${recap.rate}%`, W / 2, 610);
  g.fillStyle = MUTED;
  g.font = `600 38px ${FONT}`;
  g.fillText('of planned habits done', W / 2, 676);

  const pictures = await Promise.all(recap.pictures.slice(0, 4).map(loadImage));
  const size = 150;
  const start = W / 2 - (pictures.length * size + (pictures.length - 1) * 24) / 2;
  pictures.forEach((img, i) => g.drawImage(img, start + i * (size + 24), 740, size, size));

  const rows = [
    ['Check-ins', String(recap.checkIns)],
    ...(recap.bestDay ? [['Best day', recap.bestDay]] : []),
    ...(recap.strongest ? [['Strongest habit', recap.strongest]] : []),
  ];
  let y = 990;
  for (const [label, value] of rows) {
    g.fillStyle = 'rgba(255, 255, 255, 0.06)';
    g.beginPath();
    g.roundRect(120, y - 58, W - 240, 84, 28);
    g.fill();
    g.textAlign = 'left';
    g.fillStyle = MUTED;
    g.font = `600 34px ${FONT}`;
    g.fillText(label, 160, y);
    g.textAlign = 'right';
    g.fillStyle = TEXT;
    g.font = `800 36px ${FONT}`;
    g.fillText(value, W - 160, y);
    y += 104;
  }
  return canvas;
};

/** Opens the share sheet with the image, or saves it where sharing files isn't possible. */
export const shareCanvas = async (canvas: HTMLCanvasElement, fileName: string): Promise<'shared' | 'saved' | 'cancelled'> => {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Couldn’t make the image.');
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'saved';
};
