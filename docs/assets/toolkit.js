/* Program Ops Toolkit: small helpers shared by every page (window.Toolkit). */
(function () {
  'use strict';

  var T = {};

  T.$ = function (id) { return document.getElementById(id); };

  T.el = function (tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  T.plural = function (n, one, many) { return n === 1 ? one : many; };

  // localStorage that never throws (private windows, blocked storage).
  T.storage = {
    get: function (key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
    set: function (key, value) { try { localStorage.setItem(key, value); return true; } catch (e) { return false; } },
    remove: function (key) { try { localStorage.removeItem(key); } catch (e) {} }
  };

  // Shows a short message in a status element. ok = quiet colour, otherwise the error colour.
  T.say = function (node, text, ok) {
    if (!node) return;
    node.textContent = text;
    node.className = 'msg' + (ok ? ' ok' : '');
  };

  // Copies text to the clipboard, falling back to a hidden textarea, and reports in `status`.
  T.copy = function (text, status) {
    function ok() { T.say(status, 'Copied.', true); }
    function fallback() {
      var t = document.createElement('textarea');
      t.value = text;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      var done = false;
      try { done = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(t);
      if (done) ok();
      else T.say(status, 'Could not copy. Select the text and copy it by hand.', false);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback);
    else fallback();
  };

  // Offers a text file as a download.
  T.download = function (filename, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  };

  window.Toolkit = T;
})();
