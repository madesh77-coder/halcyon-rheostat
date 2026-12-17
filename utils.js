(function (root) {
  "use strict";

  var HalcyonUtils = {
    clamp: function (value, min, max) {
      return Math.max(min, Math.min(max, value));
    },

    lerp: function (a, b, t) {
      return a + (b - a) * t;
    },

    approach: function (current, target, maxDelta) {
      if (current < target) return Math.min(target, current + maxDelta);
      if (current > target) return Math.max(target, current - maxDelta);
      return target;
    },

    formatTime: function (seconds) {
      var s = Math.max(0, Math.ceil(seconds));
      var mins = Math.floor(s / 60);
      var secs = s % 60;
      return mins + ":" + (secs < 10 ? "0" : "") + secs;
    },

    rectOverlap: function (ax, ay, aw, ah, bx, by, bw, bh) {
      return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
    },

    distance: function (x1, y1, x2, y2) {
      var dx = x2 - x1;
      var dy = y2 - y1;
      return Math.sqrt(dx * dx + dy * dy);
    }
  };

  root.HalcyonUtils = HalcyonUtils;
})(typeof window !== "undefined" ? window : globalThis);
