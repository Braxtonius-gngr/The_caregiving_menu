/* ---------- Record a conversation ----------
 * Records the sound of a visit or a talk at the bedside and keeps it, privately, in her file as an
 * Update with the recording attached. Typing it out comes later (WhoDat). Pieces are saved on this
 * phone every 10 seconds, so if the app or the phone closes mid-visit, what was recorded so far is
 * kept and saved the next time the app opens. */
var REC_PIECE_MS = 10000;
var REC_IDX = 'recbuf_idx';

function recBestMime() {
  var tries = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
  for (var i = 0; i < tries.length; i++) { try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(tries[i])) return tries[i]; } catch (e) {} }
  return '';
}
function recCan() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); }
function recClock(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

function recordIt(pid) {
  if (!S.rec) S.rec = { pid: pid || State.activeProfile || null, state: 'idle' };
  recSheet();
}
function recSheet() {
  var r = S.rec, on = r.state === 'recording';
  openSheet('<h2 style="margin-top:0" data-nosnap>' + icon('mic') + ' Record a conversation</h2>' +
    (recCan()
      ? (on
        ? '<p class="rec-live" aria-live="polite"><span class="rec-dot" aria-hidden="true"></span> Recording <b id="recTime">' + recClock(Date.now() - r.t0) + '</b></p>' +
          '<p class="muted">Keep the app open and the phone face up near whoever is talking. You can close this box; the recording keeps going until you tap Stop and save.</p>' +
          '<div class="btn-row"><button class="btn" onclick="recStop()">' + icon('check') + ' Stop and save</button></div>'
        : '<p>Records the sound of a visit or a talk with the nurses and doctors, and keeps it in her file. Only your family can play it. Typing it out comes later.</p>' +
          '<label class="check"><input type="checkbox" id="recOk"> I told everyone in the room I am recording, and they agreed.</label>' +
          '<p class="muted">Some states require everyone&rsquo;s OK to record a conversation, and hospitals may have their own rules. Say: &ldquo;Is it OK if I record this so my family can hear it?&rdquo;</p>' +
          '<div class="btn-row"><button class="btn" onclick="recStart()">' + icon('mic') + ' Start recording</button><button class="btn ghost" onclick="closeSheet()">Close</button></div>')
      : '<p class="muted">Recording is not available in this browser. Use your phone&rsquo;s voice recorder, then add the file to a note.</p><div class="btn-row"><button class="btn ghost" onclick="closeSheet()">Close</button></div>'));
  if (on) recTick();
}
function recTick() {
  clearInterval(S.recTimer);
  S.recTimer = setInterval(function () {
    var el = document.getElementById('recTime'); if (!S.rec || S.rec.state !== 'recording') return clearInterval(S.recTimer);
    if (el) el.textContent = recClock(Date.now() - S.rec.t0);
  }, 1000);
}

function recStart() {
  var ok = document.getElementById('recOk');
  if (ok && !ok.checked) return toast('Tick the box once everyone has agreed');
  var r = S.rec, mime = recBestMime();
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
    var mr;
    try { mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : { audioBitsPerSecond: 32000 }); }
    catch (e) { mr = new MediaRecorder(stream); }
    r.id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())); r.mime = mr.mimeType || mime || 'audio/webm';
    r.stream = stream; r.mr = mr; r.n = 0; r.t0 = Date.now(); r.started = new Date().toISOString(); r.state = 'recording';
    r.saving = Promise.resolve();
    mr.ondataavailable = function (ev) {
      if (!ev.data || !ev.data.size) return;
      var n = r.n++;
      r.saving = r.saving.then(function () { return DB.meta('recbuf:' + n, ev.data); })
        .then(function () { return DB.meta(REC_IDX, { id: r.id, pid: r.pid, n: r.n, mime: r.mime, started: r.started }); })
        .catch(function () {});
    };
    mr.onstop = function () { recFinish(r); };
    mr.start(REC_PIECE_MS);
    recWake(true);
    recSheet(); refresh();
  }).catch(function (e) {
    toast(e && e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this app in your phone settings.' : 'Could not start recording: ' + ((e && e.message) || e));
  });
}
function recStop() {
  var r = S.rec; if (!r || r.state !== 'recording') return;
  r.state = 'saving'; toast('Saving the recording...');
  try { r.mr.stop(); } catch (e) { recFinish(r); }
}
function recFinish(r) {
  try { r.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
  recWake(false); clearInterval(S.recTimer);
  (r.saving || Promise.resolve()).then(function () { return recSaveFromBuffer(); }).then(function (rec) {
    S.rec = null; closeSheet();
    if (rec) { toast('Recording saved in her file'); editRecord(rec.id); }
  }).catch(function (e) { S.rec = null; toast('Saving failed: ' + ((e && e.message) || e) + '. It is still on this phone; it will be saved next time the app opens.'); });
}

// Turns the saved pieces into one recording, attached to a new Update in her file, then clears the pieces.
function recSaveFromBuffer() {
  return DB.meta(REC_IDX).then(function (idx) {
    if (!idx || !idx.n) return null;
    var reads = []; for (var i = 0; i < idx.n; i++) reads.push(DB.meta('recbuf:' + i));
    return Promise.all(reads).then(function (parts) {
      parts = parts.filter(Boolean); if (!parts.length) return null;
      var blob = new Blob(parts, { type: idx.mime }), when = idx.started || new Date().toISOString();
      var mins = Math.max(1, Math.round(blob.size / (32000 / 8) / 60));
      return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(blob); }).then(function (dataUrl) {
        var stamp = when.slice(0, 16).replace(/[:T]/g, '-');
        return DB.put('records', { kind: 'update', for_profile_id: idx.pid || State.activeProfile || ((State.profiles || [])[0] || {}).id || null, title: 'Recording, about ' + mins + ' min', occurred_at: when, fields: { text: '', recording: true } }).then(function (rec) {
          return DB.put('entry_photos', { entry_id: rec.id, entry_store: 'records', photo_data: dataUrl, photo_path: null, pos: 1, caption: null, mime: idx.mime.split(';')[0], file_name: 'recording-' + stamp + (/mp4/.test(idx.mime) ? '.m4a' : '.webm') }).then(function () { return rec; });
        });
      }).then(function (rec) {
        var clear = [DB.meta(REC_IDX, null)]; for (var i = 0; i < idx.n; i++) clear.push(DB.meta('recbuf:' + i, null));
        return Promise.all(clear).then(function () { return loadAll(); }).then(function () { refresh(); if (Sync.enabled()) syncNow(); return rec; });
      });
    });
  });
}
// On start: a recording left behind by a closed app is saved now.
function recRecover() {
  if (S.rec && S.rec.state === 'recording') return Promise.resolve();
  return DB.meta(REC_IDX).then(function (idx) {
    if (!idx || !idx.n) return;
    return recSaveFromBuffer().then(function (rec) { if (rec) toast('A recording that was cut off has been saved in her file'); });
  }).catch(function () {});
}
// Keeps the screen awake while recording, where the phone allows it.
function recWake(on) {
  try {
    if (on && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { S.recLock = l; }).catch(function () {});
    if (!on && S.recLock) { S.recLock.release().catch(function () {}); S.recLock = null; }
  } catch (e) {}
}
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && S.rec && S.rec.state === 'recording') recWake(true); });
// A recording in progress shows on Today so it is never forgotten.
function recBanner() {
  if (!S.rec || S.rec.state !== 'recording') return '';
  return '<button class="card rec-banner" onclick="recSheet()"><span class="rec-dot" aria-hidden="true"></span> Recording now. Tap to stop and save.</button>';
}
// The player shown for an attached recording.
function recPlay(p) {
  openSheet('<h2 style="margin-top:0" data-nosnap>' + icon('mic') + ' Recording</h2><p class="muted">' + esc(p.file_name || '') + '</p><div id="recPlayer">Loading...</div><div class="btn-row"><button class="btn ghost" onclick="closeSheet()">Close</button></div>');
  Sync.photoSrc(p, 'entry_photos').then(function (src) {
    var el = document.getElementById('recPlayer'); if (!el) return;
    if (!src) { el.textContent = 'This recording is not on this phone yet. Try again when you are online.'; return; }
    // The page only plays blob: sources (media-src in index.html), so turn the stored copy into one.
    var m = /^data:([^;,]+)[^,]*;base64,(.*)$/.exec(src), url = src;
    if (m) { var bin = atob(m[2]), buf = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); url = URL.createObjectURL(new Blob([buf], { type: m[1] })); }
    el.innerHTML = '<audio controls preload="metadata" style="width:100%" src="' + esc(url) + '"></audio>';
  });
}
