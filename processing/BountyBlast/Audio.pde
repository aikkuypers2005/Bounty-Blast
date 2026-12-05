// Sound: procedural SFX (sample-for-sample identical to src/audio.js) + Western music loop.
// Music: "Corncob" Kevin MacLeod (incompetech.com), CC BY 4.0. See data/MUSIC-CREDITS.txt.
//
// Uses only javax.sound.sampled (built into Java). One output line is opened when the window starts,
// and a dedicated daemon thread mixes the looping music and active SFX voices so the game never blocks.
// Headless modes (test, shots, sheets) never call initAudio(), so they never open an audio device.

import java.util.concurrent.ConcurrentLinkedQueue;
import javax.sound.sampled.AudioFormat;
import javax.sound.sampled.AudioInputStream;
import javax.sound.sampled.AudioSystem;
import javax.sound.sampled.DataLine;
import javax.sound.sampled.SourceDataLine;

final String MUSIC_FILE = "corncob.wav";
final double SFX_VOLUME = 0.6d;
final double MUSIC_VOLUME = 0.28d;

class SfxPart {
  String w;                      // sq, saw, tri, sin or noise
  double f0, f1, lp0, lp1, d, v, t;
}

class SfxEvent {
  String snd;
}

int sfxRate = 22050;
final LinkedHashMap<String, SfxPart[]> SFX_SOUNDS = new LinkedHashMap<String, SfxPart[]>();
final HashMap<String, SfxEvent> SFX_EVENTS = new HashMap<String, SfxEvent>();
boolean sfxLoaded = false;

void loadSfx() {
  if (sfxLoaded) return;
  try {
    LinkedHashMap<String, Object> data = jObj(readJson("sfx.json"));
    sfxRate = jInt(data.get("rate"));
    LinkedHashMap<String, Object> sounds = jObj(data.get("sounds"));
    LinkedHashMap<String, Object> events = jObj(data.get("events"));
    for (String name : sounds.keySet()) {
      ArrayList<Object> list = jArr(sounds.get(name));
      SfxPart[] parts = new SfxPart[list.size()];
      for (int i = 0; i < parts.length; i++) {
        LinkedHashMap<String, Object> o = jObj(list.get(i));
        SfxPart p = new SfxPart();
        p.w = jStr(o.get("w"));
        p.d = jNum(o.get("d"));
        p.v = jNum(o.get("v"));
        p.t = jNum(o.get("t"));
        if (o.get("f") != null) {
          ArrayList<Object> fa = jArr(o.get("f"));
          p.f0 = jNum(fa.get(0));
          p.f1 = jNum(fa.get(1));
        }
        Object lp = o.get("lp");
        if (lp instanceof ArrayList) {
          ArrayList<Object> lpa = jArr(lp);
          p.lp0 = jNum(lpa.get(0));
          p.lp1 = jNum(lpa.get(1));
        } else if (lp != null) {
          p.lp0 = jNum(lp);
          p.lp1 = p.lp0;
        }
        parts[i] = p;
      }
      SFX_SOUNDS.put(name, parts);
    }
    for (String name : events.keySet()) {
      LinkedHashMap<String, Object> o = jObj(events.get(name));
      SfxEvent m = new SfxEvent();
      m.snd = jStr(o.get("snd"));
      SFX_EVENTS.put(name, m);
    }
    sfxLoaded = true;
  } catch (Throwable e) {
    auError = "sfx.json: " + e;
  }
}

// Deterministic procedural SFX synthesizer (matches src/audio.js A.render sample-for-sample)
float[] renderSfx(SfxPart[] parts, int rate) {
  int total = 0;
  for (SfxPart p : parts) {
    total = Math.max(total, (int) Math.round((p.t + p.d) * rate));
  }
  float[] out = new float[total + 1];
  for (int pi = 0; pi < parts.length; pi++) {
    SfxPart p = parts[pi];
    int n = Math.max(1, (int) Math.round(p.d * rate));
    int at = (int) Math.round(p.t * rate);
    if (eq(p.w, "noise")) {
      int seed = 12345 + pi * 977;
      double y = 0.0d;
      for (int i = 0; i < n; i++) {
        double tt = i / (double) n;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        double white = seed / 1073741824.0d - 1.0d;
        double cut = p.lp0 * StrictMath.pow(p.lp1 / p.lp0, tt);
        y += (1.0d - StrictMath.exp(-2.0d * Math.PI * cut / rate)) * (white - y);
        if (at + i < out.length) {
          out[at + i] = (float) ((double) out[at + i] + y * p.v * (1.0d - tt) * Math.min(1.0d, i / 44.0d));
        }
      }
    } else {
      double phase = 0.0d;
      for (int i = 0; i < n; i++) {
        double tt = i / (double) n;
        phase += p.f0 * StrictMath.pow(p.f1 / p.f0, tt) / rate;
        double ph = phase - Math.floor(phase);
        double w;
        if (eq(p.w, "sq")) w = (ph < 0.5d ? 1.0d : -1.0d);
        else if (eq(p.w, "saw")) w = 2.0d * ph - 1.0d;
        else if (eq(p.w, "tri")) w = 1.0d - 4.0d * Math.abs(ph - 0.5d);
        else w = StrictMath.sin(2.0d * Math.PI * ph);
        if (at + i < out.length) {
          out[at + i] = (float) ((double) out[at + i] + w * p.v * (1.0d - tt) * (1.0d - tt) * Math.min(1.0d, i / 44.0d));
        }
      }
    }
  }
  for (int i = 0; i < out.length; i++) {
    out[i] = Math.max(-1.0f, Math.min(1.0f, out[i]));
  }
  return out;
}

// ---------------------------------------------------------------- playback state
volatile boolean auOn = true;
int auStarted = 0;
String auLastSound = "";
final HashMap<String, Integer> auCounts = new HashMap<String, Integer>();
final HashMap<String, Integer> auLastPlay = new HashMap<String, Integer>();
final HashMap<String, float[]> auBufs = new HashMap<String, float[]>();
int auLastEv = 0;
boolean auFresh = true;
String auError = "";

void auSetOn(boolean on) {
  auOn = on;
  if (audioOut != null) audioOut.switched = true;
}

void auPlay(String name) { auPlay(name, 1.0d); }

void auPlay(String name, double vol) {
  try {
    if (!sfxLoaded || !auOn) return;
    Integer last = auLastPlay.get(name);
    if (last != null && appTick >= last && (appTick - last) * STEP < 40.0d) return;
    SfxPart[] parts = SFX_SOUNDS.get(name);
    if (parts == null) return;
    auLastPlay.put(name, appTick);
    auStarted++;
    auLastSound = name;
    Integer c = auCounts.get(name);
    auCounts.put(name, c == null ? 1 : c + 1);
    if (audioOut == null || !audioOut.deviceOk) return;
    float[] data = auBufs.get(name);
    if (data == null) {
      data = renderSfx(parts, sfxRate);
      auBufs.put(name, data);
    }
    audioOut.add(data, Math.max(0.0d, Math.min(1.0d, vol)) * SFX_VOLUME);
  } catch (Throwable e) {
    auError = "effect " + name + ": " + e;
  }
}

void auReset() {
  auLastEv = 0;
  auFresh = true;
}

void auEvents(SimState S) {
  if (S == null || S.evs == null || !sfxLoaded) return;
  if (auFresh) {
    auFresh = false;
    auLastEv = S.tick > 30 ? S.evN : 0;
  }
  if (S.evN < auLastEv) auLastEv = 0;
  for (int i = 0; i < S.evs.size(); i++) {
    SimEvent e = S.evs.get(i);
    if (e.n <= auLastEv) continue;
    auLastEv = e.n;
    SfxEvent m = SFX_EVENTS.get(e.s);
    if (m != null) auPlay(m.snd, 1.0d);
  }
}

// ---------------------------------------------------------------- mixer thread (window mode only)
class Voice {
  float[] data;
  double pos = 0.0d, step, gain;
}

class AudioOut implements Runnable {
  volatile boolean running = true, deviceOk = false, musicOk = false, switched = false;
  volatile long framesWritten = 0, lastEmptyAt = -1;
  volatile int voicesAdded = 0, linesOpened = 0, ranEmpty = 0;
  volatile String device = "", error = "", musicInfo = "";
  SourceDataLine line = null;
  float rate = 44100.0f;
  short[] music = null;          // stereo interleaved L, R, L, R...
  int musicPos = 0;
  final ConcurrentLinkedQueue<Voice> waiting = new ConcurrentLinkedQueue<Voice>();
  final ArrayList<Voice> voices = new ArrayList<Voice>();

  void add(float[] data, double gain) {
    if (waiting.size() > 64) return;
    Voice v = new Voice();
    v.data = data;
    v.gain = gain;
    v.step = sfxRate / (double) rate;
    waiting.add(v);
    voicesAdded++;
  }

  void loadMusic() {
    try {
      File f = new File(dataPath(MUSIC_FILE));
      AudioInputStream in = AudioSystem.getAudioInputStream(f);
      AudioFormat src = in.getFormat();
      AudioFormat want = new AudioFormat(AudioFormat.Encoding.PCM_SIGNED, src.getSampleRate(), 16, 2, 4, src.getSampleRate(), false);
      if (!src.matches(want)) in = AudioSystem.getAudioInputStream(want, in);
      byte[] raw = in.readAllBytes();
      in.close();
      short[] m = new short[raw.length / 2];
      for (int i = 0; i < m.length; i++) {
        m[i] = (short) ((raw[i * 2] & 255) | (raw[i * 2 + 1] << 8));
      }
      if (m.length >= 2) {
        music = m;
        rate = src.getSampleRate();
        musicOk = true;
        musicInfo = (m.length / 2) + " frames at " + (int) rate + " Hz = " + String.format(java.util.Locale.US, "%.2f", (m.length / 2) / (double) rate) + " s";
      }
    } catch (Throwable e) {
      error = "music: " + e;
    }
  }

  public void run() {
    try {
      loadMusic();
      AudioFormat fmt = new AudioFormat(rate, 16, 2, true, false);
      DataLine.Info info = new DataLine.Info(SourceDataLine.class, fmt);
      line = (SourceDataLine) AudioSystem.getLine(info);
      int chunk = 512;
      int bufFrames = Math.max(chunk * 4, (int) (rate * 0.085f));
      LineOpener.openLine(line, fmt, bufFrames * 4);
      linesOpened++;
      line.start();
      device = line.getLineInfo() + ", buffer " + (line.getBufferSize() / 4) + " frames";
      deviceOk = true;
      byte[] out = new byte[chunk * 4];
      double gain = auOn ? 1.0d : 0.0d;
      double gainStep = 1.0d / (rate * 0.01d);
      boolean flushed = false;
      while (running) {
        if (switched) {
          switched = false;
          if (!auOn) {
            line.flush();
            voices.clear();
            waiting.clear();
            gain = 0.0d;
            flushed = true;
          }
        }
        Voice nv;
        while ((nv = waiting.poll()) != null) voices.add(nv);
        for (int i = 0; i < chunk; i++) {
          double target = auOn ? 1.0d : 0.0d;
          if (gain < target) gain = Math.min(target, gain + gainStep);
          else if (gain > target) gain = Math.max(target, gain - gainStep);
          double l = 0.0d, r = 0.0d;
          if (music != null) {
            l = music[musicPos] / 32768.0d * MUSIC_VOLUME;
            r = music[musicPos + 1] / 32768.0d * MUSIC_VOLUME;
            musicPos += 2;
            if (musicPos + 1 >= music.length) musicPos = 0;
          }
          double fx = 0.0d;
          for (int k = voices.size() - 1; k >= 0; k--) {
            Voice v = voices.get(k);
            int p0 = (int) v.pos;
            if (p0 >= v.data.length - 1) {
              voices.remove(k);
              continue;
            }
            double fr = v.pos - p0;
            fx += (v.data[p0] * (1.0d - fr) + v.data[p0 + 1] * fr) * v.gain;
            v.pos += v.step;
          }
          int li = (int) Math.round(Math.max(-1.0d, Math.min(1.0d, (l + fx) * gain)) * 32767.0d);
          int ri = (int) Math.round(Math.max(-1.0d, Math.min(1.0d, (r + fx) * gain)) * 32767.0d);
          out[i * 4] = (byte) li;
          out[i * 4 + 1] = (byte) (li >> 8);
          out[i * 4 + 2] = (byte) ri;
          out[i * 4 + 3] = (byte) (ri >> 8);
        }
        if (framesWritten > 0 && !flushed && line.available() >= line.getBufferSize()) {
          ranEmpty++;
          lastEmptyAt = framesWritten;
        }
        flushed = false;
        line.write(out, 0, out.length);
        framesWritten += chunk;
      }
    } catch (Throwable e) {
      error = (error.isEmpty() ? "" : error + "; ") + "output: " + e;
    } finally {
      deviceOk = false;
      try {
        if (line != null) {
          line.stop();
          line.close();
        }
      } catch (Throwable e) { /* ignore */ }
    }
  }
}

AudioOut audioOut = null;

void initAudio() {
  if (audioOut != null) return;
  try {
    loadSfx();
    final AudioOut ao = new AudioOut();
    audioOut = ao;
    Thread th = new Thread(ao, "BountyBlast audio");
    th.setDaemon(true);
    th.start();
    Runtime.getRuntime().addShutdownHook(new Thread(new Runnable() {
      public void run() { ao.running = false; }
    }));
  } catch (Throwable e) {
    auError = "audio: " + e;
  }
}

String audioFacts() {
  StringBuilder b = new StringBuilder();
  AudioOut ao = audioOut;
  if (ao == null) {
    b.append("no audio output started");
  } else {
    b.append("output line opened: ").append(ao.deviceOk ? "yes" : "no");
    if (ao.deviceOk) {
      boolean isOpen = false, active = false;
      long pos = -1;
      try {
        isOpen = ao.line.isOpen();
        active = ao.line.isActive();
        pos = ao.line.getLongFramePosition();
      } catch (Throwable e) { /* stays false */ }
      b.append(" (").append(ao.device).append("), line open ").append(isOpen)
        .append(", playing ").append(active)
        .append(", frames written ").append(ao.framesWritten)
        .append(", frames played ").append(pos)
        .append(", ran empty ").append(ao.ranEmpty).append(" times");
    }
    b.append("; music loop: ").append(ao.musicOk
      ? ao.musicInfo + ", at " + String.format(java.util.Locale.US, "%.2f", ao.musicPos / 2 / (double) ao.rate) + " s"
      : "not loaded");
    b.append("; voices added: ").append(ao.voicesAdded);
    if (!ao.error.isEmpty()) b.append("; error: ").append(ao.error);
  }
  b.append("; sound ").append(auOn ? "on" : "off").append("; sfx started: ").append(auStarted);
  if (!auError.isEmpty()) b.append("; error: ").append(auError);
  return b.toString();
}

String audioCounts() {
  ArrayList<String> names = new ArrayList<String>(auCounts.keySet());
  java.util.Collections.sort(names);
  StringBuilder b = new StringBuilder();
  for (String n : names) {
    b.append(b.length() > 0 ? ", " : "").append(n).append("=").append(auCounts.get(n));
  }
  return b.length() > 0 ? b.toString() : "none";
}
