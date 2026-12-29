import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import path from 'node:path';

// Expose only complete sequences of public video parts, in numeric order.
export async function homeVideos(root, assets) {
  const videos = new Map();
  for (const key of Object.keys(assets)) {
    if (!/^assets\/[\w-]+\.part00$/.test(key)) continue;
    const prefix = key.slice(0, -2);
    const parts = [];
    let size = 0;
    for (let i = 0; ; i++) {
      const name = prefix + String(i).padStart(2, '0');
      if (!Object.hasOwn(assets, name)) break;
      const file = path.join(root, name);
      const length = (await stat(file)).size;
      parts.push({file, offset:size, length});
      size += length;
    }
    videos.set('/' + prefix.slice(0, -5) + '.mp4', {parts, size});
  }
  return videos;
}

// Safari and Chromium can seek to MP4 metadata at the end before playing.
export async function streamVideo(req, res, {parts, size, contentType='video/mp4'}) {
  let start = 0, end = size - 1;
  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || !(match[1] || match[2])) {
      res.writeHead(416, {'Content-Range':'bytes */' + size}).end();
      return;
    }
    start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
    if (match[1] && match[2]) end = Math.min(end, Number(match[2]));
    if (start > end) {
      res.writeHead(416, {'Content-Range':'bytes */' + size}).end();
      return;
    }
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
  }
  res.writeHead(range ? 206 : 200, {
    'Accept-Ranges':'bytes', 'Content-Type':contentType, 'X-Content-Type-Options':'nosniff',
    'Content-Length':end-start+1, 'Cache-Control':'public, max-age=3600'
  });
  if (req.method === 'HEAD') return res.end();
  async function* chunks() {
    for (const {file, offset, length} of parts) {
      if (offset > end || res.destroyed) return;
      if (offset + length <= start) continue;
      yield* createReadStream(file, {start:Math.max(0,start-offset), end:Math.min(length-1,end-offset)});
    }
  }
  try { await pipeline(Readable.from(chunks()), res); }
  catch (error) { if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.warn('Video stream:', error.code); }
}
