"""Фортепианная аранжировка из analysis.json: правая рука — мелодия голоса, левая — бас и аккорды по тактам.
Пишет MIDI (2 дорожки + педаль) и notes.json (секунды) для предпрослушки."""
import sys, json, numpy as np, mido
out, title, midpath = sys.argv[1], sys.argv[2], sys.argv[3]
A = json.load(open(out + '/analysis.json'))
per, t0, ph, nb = A['period'], A['t0'], A['phase'], A['beats']
TPB = 480
b0 = ph - 4 if ph > 0 else 0          # MIDI начинается с начала такта (затакт входит)
tick = lambda beat: int(round((beat - b0) * TPB))
loud = np.array(A['loud']); voc = np.array(A['vocal'])
nbars = (nb - ph) // 4 + 1
def bar_of(beat): return (beat - ph) // 4
bl = np.nan_to_num(np.array([loud[max(0, ph + 4 * k):ph + 4 * k + 4].mean() if ph + 4 * k < nb else 0 for k in range(-1, nbars)]))  # [-1..nbars-1]
lo, hi = np.percentile(bl[bl > 0], 15), np.percentile(bl[bl > 0], 90)
energy = lambda bar: float(np.clip((bl[bar + 1] - lo) / (hi - lo + 1e-9), 0, 1)) if -1 <= bar < nbars else 0
vb = np.nan_to_num(np.array([voc[max(0, ph + 4 * k):ph + 4 * k + 4].mean() if ph + 4 * k < nb else 0 for k in range(-1, nbars)]))
vthr = np.percentile(vb, 55) * .5
chords = A['chords']
def chord_at(beat):
    c = chords[0]
    for x in chords:
        if x['beat'] <= beat: c = x
        else: break
    return c
notes = []  # (beat_float, len_beats, pitch, vel, hand)
def add(b, l, p, v, h):
    if 21 <= p <= 108 and l > 0: notes.append((b, l, int(p), int(np.clip(v, 20, 120)), h))
pc_in = lambda pc, lo: lo + (pc - lo) % 12
# --- правая рука: мелодия
mel = A['melody']
med = np.median([m['p'] for m in mel]) if mel else 72
shift = int(round((71 - med) / 12)) * 12
mel_bars = set()
for m in mel:
    b = m['step'] / 4; p = m['p'] + shift; e = energy(bar_of(int(b)))
    while p < 60: p += 12
    while p > 88: p -= 12
    v = 72 + 34 * e
    add(b, m['len'] / 4 * .95, p, v, 1); mel_bars.add(bar_of(int(b)))
    if e > .62 and m['len'] >= 2:      # припев: октава вниз для полноты звука
        c = chord_at(int(b)); pcs = [(c['root'] + i) % 12 for i in ([0, 3, 7] if c['q'] == 'm' else [0, 4, 7])]
        h = p - 3
        while h > p - 9 and h % 12 not in pcs: h -= 1
        if h > p - 9 and h >= 55: add(b, m['len'] / 4 * .9, h, v * .62, 1)
# --- по тактам: левая рука и связки там, где голос молчит
for bar in range(-1 if ph > 0 else 0, nbars):
    bs = ph + 4 * bar; e = energy(bar)
    if bs + 4 <= 0 or bs >= nb: continue
    for half in (0, 2):
        beat = bs + half; c = chord_at(beat); r = c['root']; third = (r + (3 if c['q'] == 'm' else 4)) % 12; fifth = (r + 7) % 12
        v = 52 + 40 * e
        if e > .62:     # припев: «качающий» бас октавами восьмыми + аккорд на долю
            for k in range(4):
                add(beat + k * .5, .45, pc_in(r, 31) + (12 if k % 2 else 0), v * (1 if k % 2 == 0 else .8), 0)
            for pc in (r, third, fifth): add(beat + 1, .9, pc_in(pc, 50), v * .7, 0)
        elif e > .25:   # куплет: разложенный аккорд 1-5-8-10
            seq = [pc_in(r, 36), pc_in(fifth, 43), pc_in(r, 48), pc_in(third, 52)]
            for k in range(4): add(beat + k * .5, 1.9 - k * .45, seq[k], v * (1 if k == 0 else .78), 0)
        else:           # тихие места: бас и квинта
            add(beat, 1.95, pc_in(r, 36), v * .9, 0); add(beat + .5, 1.45, pc_in(fifth, 43), v * .7, 0)
        if bar not in mel_bars and e > .2:   # голоса нет — правая рука держит гармонию
            top = [pc_in(x, 62) for x in (r, third, fifth)]
            if e > .62:
                for off in (0, .75, 1.5): [add(beat + off, .6, p, v * .75, 1) for p in top]
            else:
                [add(beat, 1.9, p, v * .6, 1) for p in top]
notes.sort()
# --- MIDI
mf = mido.MidiFile(ticks_per_beat=TPB); meta = mido.MidiTrack(); mf.tracks.append(meta)
meta.append(mido.MetaMessage('track_name', name=title, time=0))
meta.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(A['bpm']), time=0))
meta.append(mido.MetaMessage('time_signature', numerator=4, denominator=4, time=0))
for h, name in ((1, 'Right hand'), (0, 'Left hand')):
    tr = mido.MidiTrack(); mf.tracks.append(tr); tr.append(mido.MetaMessage('track_name', name=name, time=0)); tr.append(mido.Message('program_change', program=0, channel=h, time=0))
    ev = []
    for b, l, p, v, hh in notes:
        if hh != h: continue
        ev.append((tick(b), 1, p, v)); ev.append((tick(b + l), 0, p, 0))
    if h == 0:   # педаль: снимаем и берём на каждой смене аккорда
        for c in chords:
            ev.append((tick(c['beat']) + 10, 2, 127, 0)); ev.append((tick(c['beat'] + 2) - 15, -1, 0, 0))
    ev.sort(key=lambda x: (x[0], x[1]))
    last = 0
    for t, kind, p, v in ev:
        t = max(t, 0); dt = t - last; last = t
        if kind == 1: tr.append(mido.Message('note_on', note=p, velocity=v, channel=h, time=dt))
        elif kind == 0: tr.append(mido.Message('note_off', note=p, velocity=0, channel=h, time=dt))
        elif kind == 2: tr.append(mido.Message('control_change', control=64, value=127, channel=h, time=dt))
        else: tr.append(mido.Message('control_change', control=64, value=0, channel=h, time=dt))
mf.save(midpath)
sec = lambda b: t0 + b * per
json.dump({'notes': [[round(sec(b), 4), round(l * per, 4), p, v, h] for b, l, p, v, h in notes], 'pedal': [[sec(c['beat']) + .02, sec(c['beat'] + 2) - .03] for c in chords]}, open(out + '/notes.json', 'w'))
print('notes', len(notes), 'RH', sum(1 for n in notes if n[4] == 1), 'LH', sum(1 for n in notes if n[4] == 0), 'shift', shift, 'bars', nbars)
