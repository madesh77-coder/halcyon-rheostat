(function (root) {
  "use strict";

  function AudioSystem() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.volume = 0.24;
    this.humOscillators = [];
    this.humGain = null;
  }

  AudioSystem.prototype.setVolume = function (value) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.master && !this.muted) {
      this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.02);
    }
  };

  AudioSystem.prototype.unlock = function () {
    var AudioContextClass = root.AudioContext || root.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!this.context) {
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.context.destination);
      this.startAmbience();
    }
    if (this.context.state === "suspended") this.context.resume();
  };

  AudioSystem.prototype.tone = function (frequency, duration, type, volume, endFrequency) {
    if (!this.context || this.muted) return;
    var now = this.context.currentTime;
    var oscillator = this.context.createOscillator();
    var gain = this.context.createGain();
    oscillator.type = type || "sine";
    oscillator.frequency.setValueAtTime(frequency, now);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
    gain.gain.setValueAtTime(Math.max(0.0001, volume || 0.08), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  };

  AudioSystem.prototype.startAmbience = function () {
    var context = this.context;
    var hum = context.createGain();
    hum.gain.value = 0.018;
    hum.connect(this.master);
    this.humGain = hum;
    [55, 82.4].forEach(function (frequency, index) {
      var oscillator = context.createOscillator();
      oscillator.type = index ? "triangle" : "sine";
      oscillator.frequency.value = frequency;
      oscillator.connect(hum);
      oscillator.start();
    });

    var buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.2;
    var waves = context.createBufferSource();
    waves.buffer = buffer;
    waves.loop = true;
    var filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 260;
    var swell = context.createGain();
    swell.gain.value = 0.08;
    waves.connect(filter);
    filter.connect(swell);
    swell.connect(this.master);
    waves.start();
  };

  AudioSystem.prototype.hiss = function () {
    if (!this.context || this.muted) return;
    var context = this.context;
    var buffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.32), context.sampleRate);
    var samples = buffer.getChannelData(0);
    for (var i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    var source = context.createBufferSource();
    source.buffer = buffer;
    var filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1500;
    var gain = context.createGain();
    var now = context.currentTime;
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
  };

  AudioSystem.prototype.event = function (name) {
    if (!this.context || this.muted) return;
    if (name === "jump") this.tone(240, 0.12, "triangle", 0.045, 470);
    else if (name === "dial") this.tone(520, 0.055, "square", 0.025, 390);
    else if (name === "delivery") {
      this.tone(660, 0.16, "sine", 0.08, 880);
      var self = this;
      root.setTimeout(function () { self.tone(990, 0.23, "sine", 0.06, 1320); }, 95);
    } else if (name === "heavy") this.tone(120, 0.26, "triangle", 0.1, 68);
    else if (name === "vent") this.tone(290, 0.48, "sawtooth", 0.04, 90);
    else if (name === "warning") {
      this.tone(420, 0.24, "square", 0.055, 330);
      this.hiss();
    }
    else if (name === "crash") this.tone(180, 0.7, "sawtooth", 0.12, 38);
    else if (name === "win") {
      this.tone(523, 0.38, "sine", 0.08, 784);
      var audio = this;
      root.setTimeout(function () { audio.tone(784, 0.46, "sine", 0.07, 1047); }, 190);
    }
  };

  AudioSystem.prototype.setMuted = function (muted) {
    this.muted = muted;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.24, this.context.currentTime, 0.035);
    }
  };

  root.AudioSystem = AudioSystem;
}(typeof window !== "undefined" ? window : globalThis));
