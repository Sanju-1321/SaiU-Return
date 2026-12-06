/* Progressive enhancement only. Every page works with JavaScript off. */
(function () {
  'use strict';

  // Show the chosen photo's size before upload, so a 12 MB photo on a slow
  // campus connection is not a silent failure at submit time.
  var input = document.querySelector('input[type="file"][name="photo"]');
  if (input) {
    input.addEventListener('change', function () {
      var help = document.getElementById('photo-help');
      if (!help || !input.files || !input.files[0]) return;
      var f = input.files[0];
      var mb = (f.size / (1024 * 1024)).toFixed(1);
      help.textContent = f.name + ' · ' + mb + ' MB. Location data and camera details are removed before it is stored.';
      if (f.size > 5 * 1024 * 1024) {
        help.textContent = f.name + ' is ' + mb + ' MB — too large. Use a photo under 5 MB, or hand the item in without one.';
      }
    });
  }

  // Codes are six digits or six characters; strip spaces people paste in.
  var code = document.getElementById('code');
  if (code) {
    code.addEventListener('input', function () {
      code.value = code.value.replace(/\s+/g, '').slice(0, 6);
    });
  }

  var handover = document.querySelector('input[name="code"]');
  if (handover) {
    handover.addEventListener('input', function () {
      handover.value = handover.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    });
  }
})();
