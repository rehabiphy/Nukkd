// A shared invite link (https://nukkd.rehabiphy.com/?ref=AB3K9Q#download)
// shows the friend's code, to type in when signing up in the app.
(function () {
  var code = (new URLSearchParams(window.location.search).get('ref') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  // Codes are 6 letters and digits (backend/services/referralService.js).
  if (!/^[A-Z2-9]{6}$/.test(code)) return;
  var note = document.getElementById('invite-note');
  var slot = document.getElementById('invite-code');
  if (!note || !slot) return;
  slot.textContent = code;
  note.hidden = false;
})();
