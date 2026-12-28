#!/usr/bin/env python3
"""
Aimator Promo Video Assembler (Real Fluid 24fps/30fps 2D Animation — Zero PowerPoint Slides!)
Usage:
  python scripts/build-promo.py [path/to/anime-clip.mp4] ["Prompt text"] ["Optional credit line"]
  Or drop marketing/anime-clip.mp4 and run: npm run promo
"""
import json
import os
import subprocess
import sys
import wave
import cv2
import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MKT = os.path.join(ROOT, "marketing")
CAP = os.path.join(MKT, "ui-captures")
W, H = 1920, 1080
FPS = 30
SR = 48000


def load_font(size, bold=True, mono=False):
    candidates = (
        ["C:/Windows/Fonts/consolab.ttf", "C:/Windows/Fonts/consola.ttf"]
        if mono
        else (
            ["C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf"]
            if bold
            else ["C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf"]
        )
    )
    for c in candidates:
        if os.path.exists(c):
            return ImageFont.truetype(c, size)
    return ImageFont.load_default()


def clamp01(t):
    return max(0.0, min(1.0, float(t)))


def ease_in_out_cubic(t):
    t = clamp01(t)
    return 4 * t * t * t if t < 0.5 else 1.0 - ((-2 * t + 2) ** 3) / 2.0


def ease_in_out_quint(t):
    t = clamp01(t)
    return 16 * t**5 if t < 0.5 else 1.0 - ((-2 * t + 2) ** 5) / 2.0


def ease_out_expo(t):
    t = clamp01(t)
    return 1.0 if t >= 1.0 else 1.0 - (2.0 ** (-10.0 * t))


def load_bgr(path):
    img = cv2.imread(path)
    if img is None:
        raise RuntimeError(f"Missing image: {path}")
    if img.shape[1] != W or img.shape[0] != H:
        img = cv2.resize(img, (W, H), interpolation=cv2.INTER_LANCZOS4)
    return img


def zoom_crop(img, cx, cy, zoom):
    ih, iw = img.shape[:2]
    z = max(1.0, float(zoom))
    cw, ch = iw / z, ih / z
    x1 = max(0.0, min(iw - cw, cx - cw * 0.5))
    y1 = max(0.0, min(ih - ch, cy - ch * 0.5))
    src = np.float32([[x1, y1], [x1 + cw, y1], [x1, y1 + ch]])
    dst = np.float32([[0, 0], [W, 0], [0, H]])
    M = cv2.getAffineTransform(src, dst)
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)


def fit_cinema_letterbox(frame_bgr):
    """Preserve ultra-wide 2.39:1 cinema framing cleanly inside 1920x1080 without cutting off action."""
    ih, iw = frame_bgr.shape[:2]
    s = min(W / max(1, iw), H / max(1, ih))
    nw, nh = int(iw * s), int(ih * s)
    resized = cv2.resize(frame_bgr, (nw, nh), interpolation=cv2.INTER_LANCZOS4)
    canvas = np.full((H, W, 3), (10, 10, 12), dtype=np.uint8)
    ox = (W - nw) // 2
    oy = (H - nh) // 2
    canvas[oy : oy + nh, ox : ox + nw] = resized
    return canvas


def add_flat_callout(frame_bgr, title, subtitle=None, align="bottom-left"):
    pil = Image.fromarray(cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB))
    draw = ImageDraw.Draw(pil)
    f_title = load_font(42, bold=True)
    f_sub = load_font(21, bold=False, mono=True)
    pad_x, pad_y = 26, 16
    tb = draw.textbbox((0, 0), title, font=f_title)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    sw, sh, sb = 0, 0, (0, 0, 0, 0)
    if subtitle:
        sb = draw.textbbox((0, 0), subtitle, font=f_sub)
        sw, sh = sb[2] - sb[0], sb[3] - sb[1]
    box_w = max(tw, sw) + pad_x * 2 + 16
    box_h = th + (sh + 16 if subtitle else 0) + pad_y * 2 + 6
    bx = 64 if align in ("bottom-left", "top-left") else (W - box_w) // 2
    by = 54 if align == "top-left" else H - box_h - 54
    draw.rectangle([bx, by, bx + box_w, by + box_h], fill=(15, 16, 19), outline=(58, 60, 68), width=2)
    draw.rectangle([bx, by, bx + 8, by + box_h], fill=(45, 140, 235))
    draw.text((bx + pad_x + 8, by + pad_y - tb[1]), title, font=f_title, fill=(244, 246, 250))
    if subtitle:
        draw.text((bx + pad_x + 8, by + pad_y + th + 14 - sb[1]), subtitle, font=f_sub, fill=(92, 182, 255))
    return cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)


def render_title_card(title, subtitle, tag, t_norm, credit=None):
    pil = Image.new("RGB", (W, H), (14, 15, 18))
    draw = ImageDraw.Draw(pil)
    for x in range(0, W, 120):
        draw.line([(x, 0), (x, H)], fill=(23, 24, 29), width=1)
    for y in range(0, H, 120):
        draw.line([(0, y), (W, y)], fill=(23, 24, 29), width=1)
    p = ease_out_expo(min(1.0, t_norm * 1.9))
    bx, by = W // 2 - 42, H // 2 - 210
    draw.rectangle([bx, by, bx + 84, by + 84], fill=(24, 38, 64), outline=(76, 120, 217), width=3)
    f_badge = load_font(42, bold=True)
    bb = draw.textbbox((0, 0), "An", font=f_badge)
    draw.text((bx + (84 - (bb[2] - bb[0])) // 2, by + 16), "An", font=f_badge, fill=(126, 178, 255))
    f_main = load_font(124, bold=True)
    mb = draw.textbbox((0, 0), title, font=f_main)
    draw.text(((W - (mb[2] - mb[0])) // 2, H // 2 - 92 + int((1.0 - p) * 48)), title, font=f_main, fill=(242, 244, 248))
    bar_w = int(640 * p)
    draw.rectangle([(W - bar_w) // 2, H // 2 + 54, (W + bar_w) // 2, H // 2 + 60], fill=(45, 140, 235))
    f_sub = load_font(36, bold=True)
    sb = draw.textbbox((0, 0), subtitle, font=f_sub)
    draw.text(((W - (sb[2] - sb[0])) // 2, H // 2 + 86), subtitle, font=f_sub, fill=(140, 198, 250))
    if tag:
        f_tag = load_font(22, bold=False, mono=True)
        tb = draw.textbbox((0, 0), tag, font=f_tag)
        draw.text(((W - (tb[2] - tb[0])) // 2, H // 2 + 150), tag, font=f_tag, fill=(140, 145, 155))
    if credit:
        f_cr = load_font(15, bold=False, mono=True)
        cb = draw.textbbox((0, 0), credit, font=f_cr)
        draw.text(((W - (cb[2] - cb[0])) // 2, H - 46), credit, font=f_cr, fill=(92, 96, 108))
    return cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)


def build_mixed_audio(total_sec, wav_path, key_times, click_time, clip_path, clip_start_s, clip_dur_s):
    n = int(total_sec * SR)
    t = np.arange(n, dtype=np.float32) / SR
    L = np.zeros(n, dtype=np.float32)
    R = np.zeros(n, dtype=np.float32)
    rng = np.random.default_rng(11)

    # Subtle ambient bass bed ONLY during UI intro/prompt/outro (ducks cleanly during real movie clip!)
    bed_mask = np.ones(n, dtype=np.float32)
    c_start = int(clip_start_s * SR)
    c_end = min(n, int((clip_start_s + clip_dur_s) * SR))
    if c_end > c_start:
        bed_mask[c_start:c_end] = 0.05
    drone = (0.06 * np.sin(2 * np.pi * 55.0 * t) + 0.03 * np.sin(2 * np.pi * 110.0 * t)) * bed_mask
    L += drone
    R += drone

    def add_mono(start_s, sig, gain=1.0):
        idx = int(start_s * SR)
        end = min(n, idx + len(sig))
        if idx >= n or end <= idx:
            return
        seg = sig[: end - idx] * gain
        L[idx:end] += seg
        R[idx:end] += seg

    for idx_k, kt in enumerate(key_times):
        ks = np.arange(int(0.022 * SR), dtype=np.float32) / SR
        click = (
            rng.standard_normal(len(ks)).astype(np.float32) * np.exp(-ks * 260.0) * 0.48
            + np.sin(2 * np.pi * (2400 + (idx_k % 5) * 180) * ks) * np.exp(-ks * 320.0) * 0.28
        )
        add_mono(kt, click, gain=0.55)

    # Direct Cut click + crisp confirmation ping + transition riser
    cs = np.arange(int(0.4 * SR), dtype=np.float32) / SR
    ping = np.sin(2 * np.pi * 880 * cs) * np.exp(-cs * 10.0) * 0.35 + np.sin(2 * np.pi * 1320 * cs) * np.exp(-cs * 8.0) * 0.25
    add_mono(click_time, ping, gain=0.8)

    # Mix original studio stereo soundtrack from the real hand-drawn animation clip!
    tmp_clip_wav = os.path.join(MKT, "_clip_audio_tmp.wav")
    res = subprocess.run(
        [FFMPEG, "-y", "-i", clip_path, "-vn", "-ac", "2", "-ar", str(SR), "-t", f"{clip_dur_s:.3f}", tmp_clip_wav],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if res.returncode == 0 and os.path.exists(tmp_clip_wav):
        try:
            with wave.open(tmp_clip_wav, "rb") as wf:
                raw = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32767.0
                if wf.getnchannels() == 2:
                    raw = raw.reshape(-1, 2)
                    # Smooth 0.25s audio fade in/out on the showcase clip
                    fade_len = min(int(0.25 * SR), len(raw) // 4)
                    if fade_len > 10:
                        ramp = np.linspace(0.0, 1.0, fade_len, dtype=np.float32)[:, None]
                        raw[:fade_len] *= ramp
                        raw[-fade_len:] *= ramp[::-1]
                    idx = int(clip_start_s * SR)
                    end = min(n, idx + len(raw))
                    L[idx:end] += raw[: end - idx, 0] * 0.96
                    R[idx:end] += raw[: end - idx, 1] * 0.96
        finally:
            os.remove(tmp_clip_wav)

    fade_out = np.clip((total_sec - t) / 1.0, 0.0, 1.0)
    stereo = np.stack([np.tanh(L * fade_out), np.tanh(R * fade_out)], axis=1)
    pcm = np.clip(stereo * 32767.0, -32767, 32767).astype(np.int16)
    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def main():
    clip_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(MKT, "anime-clip.mp4")
    prompt_str = (
        sys.argv[2]
        if len(sys.argv) > 2
        else "2D hand-drawn action anime: mid-air cloud leap slicing jet wing + stormy lightning airship duel, 24fps"
    )
    credit = sys.argv[3] if len(sys.argv) > 3 else 'Showcase animation: "Hero" by Blender Studio (CC-BY 4.0)'

    if not os.path.exists(clip_path):
        print(f"ERROR: Real anime video clip not found at: {clip_path}")
        sys.exit(1)

    layout = json.load(open(os.path.join(CAP, "aimode_layout.json"), "r", encoding="utf-8"))
    ta, btn = layout["textarea"], layout["button"]
    img_aimode = load_bgr(os.path.join(CAP, "hero_aimode_empty.png"))
    img_studio = load_bgr(os.path.join(CAP, "hero_studio_slash.png"))
    img_mcp = load_bgr(os.path.join(CAP, "hero_mcp_modal.png"))

    cap = cv2.VideoCapture(clip_path)
    src_fps = cap.get(cv2.CAP_PROP_FPS) or 23.976
    src_frames = []
    while True:
        ok, fr = cap.read()
        if not ok:
            break
        src_frames.append(fit_cinema_letterbox(fr))
    cap.release()
    if not src_frames:
        raise RuntimeError(f"Could not decode video frames from {clip_path}")

    clip_dur_s = len(src_frames) / src_fps
    F_INTRO = 66        # 2.2s
    F_PROMPT = 168      # 5.6s (unhurried zoom + readable typing + Direct Cut click!)
    F_CLIP = max(30, int(round(clip_dur_s * FPS)))  # ~14.4s real fluid 2D animation!
    F_STUDIO = 72       # 2.4s
    F_MCP = 66          # 2.2s
    F_OUTRO = 78        # 2.6s
    total_sec = (F_INTRO + F_PROMPT + F_CLIP + F_STUDIO + F_MCP + F_OUTRO) / FPS

    key_times = [(F_INTRO + 42 + int((ci / len(prompt_str)) * 88)) / FPS for ci in range(len(prompt_str))]
    click_time = (F_INTRO + 148) / FPS
    wav_path = os.path.join(MKT, "_promo_audio_tmp.wav")
    build_mixed_audio(total_sec, wav_path, key_times, click_time, clip_path, (F_INTRO + F_PROMPT) / FPS, clip_dur_s)

    out_mp4 = os.path.join(MKT, "aimator-promo.mp4")
    proc = subprocess.Popen(
        [
            FFMPEG, "-y", "-f", "rawvideo", "-vcodec", "rawvideo", "-s", f"{W}x{H}",
            "-pix_fmt", "bgr24", "-r", str(FPS), "-i", "-", "-i", wav_path,
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "medium", "-crf", "17",
            "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out_mp4,
        ],
        stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    f_prompt = load_font(15, bold=False, mono=True)
    f_btn = load_font(12, bold=True)
    ta_cx, ta_cy = ta["x"] + ta["w"] * 0.5, ta["y"] + ta["h"] * 0.55

    # 1. Flat Title Intro
    for i in range(F_INTRO):
        proc.stdin.write(render_title_card("AIMATOR", "2D ANIME. ZERO DRAWING.", "AFTER EFFECTS STYLE  •  AI-NATIVE  •  MCP", i / 48.0).tobytes())

    # 2. Live AI Mode -> Smooth 3.05x Zoom onto Prompt Text -> Click Direct Cut
    for i in range(F_PROMPT):
        base_pil = Image.fromarray(cv2.cvtColor(img_aimode, cv2.COLOR_BGR2RGB))
        draw = ImageDraw.Draw(base_pil)
        tx1, ty1, tx2, ty2 = int(ta["x"]), int(ta["y"]), int(ta["x"] + ta["w"]), int(ta["y"] + ta["h"])
        draw.rectangle([tx1, ty1, tx2, ty2], fill=(16, 17, 20), outline=(45, 140, 235), width=2)
        shown = prompt_str[: int(len(prompt_str) * clamp01((i - 42) / 88.0))]
        caret = "|" if (i // 8) % 2 == 0 and i < 144 else ""
        max_c = max(24, int((ta["w"] - 18) / 9))
        lines, cur = [], ""
        for word in (shown + caret).split(" "):
            cand = f"{cur} {word}".strip()
            if len(cand) > max_c and cur:
                lines.append(cur)
                cur = word
            else:
                cur = cand
        if cur:
            lines.append(cur)
        for li, ln in enumerate(lines[:4]):
            draw.text((tx1 + 8, ty1 + 7 + li * 16), ln, font=f_prompt, fill=(238, 244, 255))
        bx1, by1, bx2, by2 = int(btn["x"]), int(btn["y"]), int(btn["x"] + btn["w"]), int(btn["y"] + btn["h"])
        if 146 <= i <= 164:
            draw.rectangle([bx1, by1, bx2, by2], fill=(95, 180, 255), outline=(255, 255, 255), width=2)
            draw.text((bx1 + 16, by1 + 5), "Directing...", font=f_btn, fill=(10, 14, 20))
        if i >= 124:
            cp = ease_in_out_cubic(clamp01((i - 124) / 22.0))
            mx = int((tx1 + 110) * (1 - cp) + (bx1 + btn["w"] * 0.55) * cp)
            my = int((ty1 + 38) * (1 - cp) + (by1 + btn["h"] * 0.55) * cp)
            draw.polygon([(mx, my), (mx, my + 20), (mx + 6, my + 15), (mx + 13, my + 15)], fill=(255, 255, 255), outline=(10, 10, 12))
        comp = cv2.cvtColor(np.array(base_pil), cv2.COLOR_RGB2BGR)
        if i < 14:
            z, fp = 1.0, 0.0
        elif i < 48:
            fp = ease_in_out_quint((i - 14) / 34.0)
            z = 1.0 + 2.05 * fp
        elif i < 148:
            fp, z = 1.0, 3.05 + 0.14 * ((i - 48) / 100.0)
        else:
            fp, z = 1.0, 3.19 + 0.40 * ease_in_out_cubic((i - 148) / 20.0)
        fr = zoom_crop(comp, W * 0.5 * (1 - fp) + (ta_cx - 12) * fp, H * 0.5 * (1 - fp) + (ta_cy + 14) * fp, z)
        if i < 146:
            fr = add_flat_callout(fr, "TYPE ONE PROMPT.", "AI MODE  •  ZERO TOOLS  •  PURE DIRECTION", "top-left")
        proc.stdin.write(fr.tobytes())

    # 3. 100% REAL FLUID 24FPS HAND-DRAWN 2D ACTION ANIMATION (ZERO STATIC SLIDES!)
    for i in range(F_CLIP):
        src_idx = min(len(src_frames) - 1, int((i / FPS) * src_fps))
        proc.stdin.write(src_frames[src_idx].tobytes())

    # 4. Real Aimator Studio X-Sheet & Cel Keyer Zoom
    for i in range(F_STUDIO):
        zp = ease_in_out_cubic(clamp01((i / (F_STUDIO - 1) - 0.10) / 0.72))
        fr = zoom_crop(img_studio, W * 0.5 * (1 - zp) + (W * 0.84) * zp, H * 0.5 * (1 - zp) + (H * 0.40) * zp, 1.0 + 0.85 * zp)
        fr = add_flat_callout(fr, "JAPANESE X-SHEET & CEL KEYER", "HOLD ON 1s / 2s / 3s  •  FOOT-PIN  •  AI VIDEO 2s", "bottom-left")
        proc.stdin.write(fr.tobytes())

    # 5. Real Aimator 29 MCP Tools Bridge Zoom
    for i in range(F_MCP):
        fr = zoom_crop(img_mcp, W * 0.5, H * 0.5, 1.08 + 0.22 * ease_in_out_cubic(i / (F_MCP - 1)))
        fr = add_flat_callout(fr, "29 MCP TOOLS BUILT IN", "CLAUDE  •  ANTIGRAVITY  •  CURSOR  •  ANY AI", "bottom-left")
        proc.stdin.write(fr.tobytes())

    # 6. Flat End Card + Clean CC-BY Attribution
    for i in range(F_OUTRO):
        proc.stdin.write(render_title_card("AIMATOR", "AI-NATIVE 2D ANIME STUDIO", "github.com/adxdits/aimator", i / 40.0, credit=credit).tobytes())

    proc.stdin.close()
    proc.wait()
    if os.path.exists(wav_path):
        os.remove(wav_path)
    print(f"SUCCESS: Created {out_mp4} ({os.path.getsize(out_mp4) / (1024 * 1024):.2f} MB, {total_sec:.1f}s @ 30fps with studio audio!)")


if __name__ == "__main__":
    main()
