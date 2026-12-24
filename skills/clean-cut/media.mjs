// Phone footage in, a light upright SDR copy with a steady frame rate out. The original is only read.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { round, UserError } from '../../scripts/kit.mjs'

const RATE = 16000

function run(program, args, { binary = false, cwd } = {}) {
  const result = spawnSync(program, args, { cwd, encoding: binary ? 'buffer' : 'utf8', windowsHide: true, maxBuffer: 1024 ** 3 })
  if (result.error || result.status !== 0) {
    const last = String(result.stderr ?? '').trim().split('\n').at(-1)
    throw new UserError(`${program} failed: ${result.error?.message || last}`)
  }
  return result.stdout
}

export function probe(file) {
  if (!file || !existsSync(file)) throw new UserError(`Video not found: ${file ?? ''}`)
  let data
  try { data = JSON.parse(run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', resolve(file)])) }
  catch { throw new UserError(`${file} is not a video that can be read. Check the file, or export it again from the phone.`) }
  const video = data.streams.find(stream => stream.codec_type === 'video' && !stream.disposition?.attached_pic)
  // Newer iPhones add a spatial audio track that FFmpeg cannot read, next to the normal one.
  const audio = data.streams.find(stream => stream.codec_type === 'audio' && stream.codec_name && stream.codec_name !== 'none')
  if (!video) throw new UserError('That file has no picture. This needs a video.')
  if (!audio) throw new UserError('That video has no sound, so there is nothing to cut by.')
  const rotation = Number(video.side_data_list?.find(item => item.rotation !== undefined)?.rotation ?? video.tags?.rotate ?? 0)
  const [sarW, sarH] = String(video.sample_aspect_ratio || '1:1').split(':').map(Number)
  const stored = [video.width * (sarW > 0 && sarH > 0 ? sarW / sarH : 1), video.height]
  const [width, height] = Math.abs(rotation) % 180 === 90 ? [stored[1], stored[0]] : stored
  const ratio = text => { const [a, b] = String(text).split('/').map(Number); return b ? a / b : a || 0 }
  const average = ratio(video.avg_frame_rate) || ratio(video.r_frame_rate) || 30
  const transfer = video.color_transfer
  const stat = statSync(file)
  return {
    file: resolve(file), size: stat.size, mtime: Math.round(stat.mtimeMs),
    duration: Number(data.format.duration ?? video.duration),
    width: Math.round(width), height: Math.round(height), rotation,
    codec: video.codec_name, fps: average, vfr: Math.abs(ratio(video.r_frame_rate) - average) > average * 0.01,
    hdr: transfer === 'arib-std-b67' ? 'hlg' : transfer === 'smpte2084' ? 'pq' : null,
    matrix: video.color_space, videoIndex: video.index, audioIndex: audio.index,
    // Words were timed from the sound alone; this puts them on the video's clock.
    audioDelay: Math.max(0, Number(audio.start_time || 0) - Number(data.format.start_time || 0)),
  }
}

export const outputFps = info => info.fps > 23 && info.fps < 24.5 ? 24 : info.fps >= 24.5 && info.fps < 26 ? 25 : 30

/** Mono samples on the same clock as the editing copy. */
export function readAudio(info) {
  const bytes = run('ffmpeg', ['-v', 'error', '-nostdin', '-i', info.file, '-map', `0:${info.audioIndex}`, '-ac', '1',
    '-af', `aresample=${RATE}:async=1:first_pts=0,highpass=f=80`, '-f', 's16le', '-'], { binary: true })
  const samples = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.length / 2))
  if (samples.length < RATE / 2) throw new UserError('The sound in that video is too short to cut.')
  return { samples, rate: RATE }
}

// HDR to normal video, without depending on filters some FFmpeg builds leave out.
export function hdrToSdr(rgb, kind) {
  let nits
  if (kind === 'pq') {
    nits = rgb.map(value => {
      const power = value ** (1 / 78.84375)
      return 10000 * (Math.max(power - 0.8359375, 0) / (18.8515625 - 18.6875 * power)) ** (1 / 0.1593017578125)
    })
  } else {
    const scene = rgb.map(value => value <= 0.5 ? value * value / 3 : (Math.exp((value - 0.55991073) / 0.17883277) + 0.28466892) / 12)
    const gain = 1000 * (0.2627 * scene[0] + 0.678 * scene[1] + 0.0593 * scene[2]) ** 0.2
    nits = scene.map(value => value * gain)
  }
  // 203 nits is HDR's paper white. Below the knee stays as it is, highlights roll into the last part.
  const light = nits.map(value => value / 203)
  const [r, g, b] = light
  const wide = [1.6605 * r - 0.5876 * g - 0.0728 * b, -0.1246 * r + 1.1329 * g - 0.0083 * b, -0.0182 * r - 0.1006 * g + 1.1187 * b]
    .map(value => Math.max(0, value))
  const top = Math.max(...wide)
  const knee = 0.7
  const peak = 1000 / 203
  const rolled = top <= knee ? top : knee + (1 - knee) * (1 - Math.exp(-(top - knee) / (1 - knee))) / (1 - Math.exp(-(peak - knee) / (1 - knee)))
  return wide.map(value => Math.min(1, value * (top ? rolled / top : 1)) ** (1 / 2.4))
}

function cube(kind, size = 65) {
  const lines = [`LUT_3D_SIZE ${size}`]
  for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
    lines.push(hdrToSdr([r, g, b].map(v => v / (size - 1)), kind).map(v => v.toFixed(5)).join(' '))
  }
  return lines.join('\n') + '\n'
}

// Run with the folder holding hdr.cube as the working folder: filter strings cannot hold Windows paths.
function colorChain(info, width, height) {
  const size = `${width}:${height}`
  if (info.hdr) {
    return [`scale=${size}:in_color_matrix=bt2020`, 'format=gbrp10le', 'lut3d=file=hdr.cube:interp=tetrahedral',
      'setparams=color_primaries=bt709:color_trc=bt709', 'scale=out_color_matrix=bt709:out_range=tv', 'format=yuv420p']
  }
  const old = /170m|470bg/.test(info.matrix ?? '')
  return [`scale=${size}:out_range=tv${old ? ':in_color_matrix=bt601:out_color_matrix=bt709' : ''}`, 'format=yuv420p']
}

function withTemp(info, work) {
  const temp = mkdtempSync(join(tmpdir(), 'clean-cut-'))
  try {
    if (info.hdr) writeFileSync(join(temp, 'hdr.cube'), cube(info.hdr))
    return work(temp)
  } finally { rmSync(temp, { recursive: true, force: true }) }
}

const even = value => Math.max(2, Math.round(value / 2) * 2)

/** Long side up to 1920; a wide video that will be cropped to vertical keeps more height. */
export function copySize(info, reframe) {
  const limit = reframe && info.width > info.height
    ? Math.min(1, 1440 / info.height)
    : Math.min(1, 1920 / Math.max(info.width, info.height))
  return [even(info.width * limit), even(info.height * limit)]
}

export function makeCopy(info, target, { from, to, width, height, fps }) {
  const partial = `${target}.part.mp4`
  try {
    withTemp(info, temp => run('ffmpeg', ['-v', 'error', '-nostdin', '-y',
      ...(from > 0 ? ['-ss', String(round(from))] : []), '-i', info.file,
      ...(to < info.duration ? ['-t', String(round(to - from))] : []),
      '-map', `0:${info.videoIndex}`, '-map', `0:${info.audioIndex}`, '-map_metadata', '-1',
      '-vf', [`fps=${fps}:start_time=0`, ...colorChain(info, width, height), 'setsar=1'].join(','),
      '-af', 'aresample=48000:async=1:first_pts=0', '-ac', '2',
      // A keyframe every second lets the editor jump anywhere at once.
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-g', String(fps), '-keyint_min', String(fps),
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', partial], { cwd: temp }))
    try { renameSync(partial, target) }
    catch { throw new UserError('Could not replace the editing copy. Close the project in the HyperFrames app and run this again.') }
  } finally { rmSync(partial, { force: true }) }
}

/** A soft, dark still of the scene to sit behind a wide picture in a vertical frame. */
export function backdrop(copy, time, target) {
  run('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-ss', String(round(time)), '-i', resolve(copy), '-frames:v', '1',
    '-vf', 'scale=270:480:force_original_aspect_ratio=increase,crop=270:480,gblur=sigma=9,colorchannelmixer=rr=0.38:gg=0.38:bb=0.38',
    '-q:v', '4', resolve(target)])
}

/** Stills with a line every tenth of the width, to read where a face is. */
export function grid(info, times, target) {
  const [width, height] = info.width >= info.height ? [960, even(960 * info.height / info.width)] : [even(720 * info.width / info.height), 720]
  const lines = Array.from({ length: 9 }, (_, i) => i + 1)
    .map(i => `drawbox=x=iw*${i}/10-1:y=0:w=2:h=ih:color=${i === 5 ? 'red' : i % 2 ? 'white@0.45' : 'yellow@0.7'}:t=fill`)
  withTemp(info, temp => {
    times.forEach((time, i) => {
      run('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-ss', String(time), '-i', info.file, '-map', `0:${info.videoIndex}`,
        '-frames:v', '1', '-vf', [...colorChain(info, width, height), ...lines].join(','), join(temp, `still-${i + 1}.png`)], { cwd: temp })
      if (!existsSync(join(temp, `still-${i + 1}.png`))) throw new UserError(`No picture at ${time}s. The video is ${Math.floor(info.duration)}s long.`)
    })
    run('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-i', join(temp, 'still-%d.png'),
      '-vf', `tile=1x${times.length}:padding=12:color=black`, '-frames:v', '1', '-q:v', '3', resolve(target)])
  })
}
