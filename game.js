(function (root) {
  "use strict";

  function makePlatforms(features, time) {
    var platforms = [
      { x: 0, y: 460, w: 360, h: 26, kind: "rock", id: "west" }
    ];
    var spanX = 360;
    if (features.movingWalkway) spanX += Math.sin(time * 0.82) * 22;
    platforms.push({ x: spanX, y: features.highLedges ? 412 : 421, w: 190, h: 18, kind: "wood", id: "span", moving: !!features.movingWalkway });
    platforms.push({ x: 540, y: features.highLedges ? 374 : 390, w: 280, h: 30, kind: "rock", id: "east" });
    platforms.push({ x: 810, y: 444, w: 150, h: 26, kind: "wood", id: "dock" });
    return platforms;
  }

  function GameEngine(audio) {
    this.audio = audio;
    this.listeners = Object.create(null);
    this.reset(0);
  }

  GameEngine.prototype.on = function (event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  };

  GameEngine.prototype.emit = function (event, payload) {
    var list = this.listeners[event];
    if (!list) return;
    for (var i = 0; i < list.length; i++) list[i](payload);
  };

  GameEngine.prototype.reset = function (phaseIndex) {
    var safeIndex = (typeof phaseIndex === "number" && isFinite(phaseIndex)) ? Math.max(0, Math.min(PHASES.length - 1, Math.floor(phaseIndex))) : 0;
    this.phaseIndex = safeIndex;
    this.phase = PHASES[safeIndex];
    this.features = this.phase.features;
    this.time = 0;
    this.elapsed = 0;
    this.delivered = 0;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.objectiveNotice = "";
    this.objectiveNoticeTimer = 0;
    this.pressure = this.features.pressureStart || CONFIG.initialPressure;
    this.peakPressure = this.pressure;
    this.resistance = { A: CONFIG.initialResistance, B: CONFIG.initialResistance };
    this.beltSpeed = { A: CONFIG.beltBaseSpeed - CONFIG.beltResistanceFactor * CONFIG.initialResistance, B: CONFIG.beltBaseSpeed - CONFIG.beltResistanceFactor * CONFIG.initialResistance };
    this.player = { x: 116, y: 426, vx: 0, vy: 0, onGround: false, coyote: 0, jumpBuffer: 0, facing: 1, walkCycle: 0, lastPlatform: null };
    this.platforms = makePlatforms(this.features, 0);
    this.pods = [];
    this.nextSpawn = 0;
    this.reason = "";
    this.outcome = "";
    this.ventFlash = 0;
    this.shake = 0;
    this.bossX = this.features.boss ? 636 : null;
    this.warningPlayed = false;
    this.steam = [];
    this.shards = [];
  };

  GameEngine.prototype.begin = function (phaseIndex) {
    this.reset(phaseIndex);
  };

  GameEngine.prototype.nearestStation = function () {
    if (!this.player.onGround) return null;
    var px = this.player.x + CONFIG.playerWidth / 2;
    var aDistance = Math.abs(px - 204);
    var bDistance = Math.abs(px - 680);
    return Math.min(aDistance, bDistance) <= 68 ? (aDistance < bDistance ? "A" : "B") : null;
  };

  GameEngine.prototype.nearVent = function () {
    return Math.abs(this.player.x + CONFIG.playerWidth / 2 - 472) < 70 && this.player.y + CONFIG.playerHeight > 350;
  };

  GameEngine.prototype.isStationLocked = function (station) {
    if (this.features.stickyStation !== station) return false;
    var cycle = this.time % 24;
    return cycle >= 16 && cycle < 18.6;
  };

  GameEngine.prototype.stationWarning = function () {
    if (!this.features.stickyStation) return false;
    var cycle = this.time % 24;
    return cycle >= 13.5 && cycle < 16;
  };

  GameEngine.prototype.changeResistance = function (station, amount) {
    if (this.outcome || !station || this.isStationLocked(station)) return false;
    var next = Math.max(CONFIG.resistanceMin, Math.min(CONFIG.resistanceMax, this.resistance[station] + amount));
    if (next === this.resistance[station]) return false;
    this.resistance[station] = Math.round(next * 100) / 100;
    this.audio.event("dial");
    return true;
  };

  GameEngine.prototype.ventPressure = function () {
    if (!this.features.vent || !this.nearVent() || this.ventFlash > 0) return false;
    this.pressure = Math.max(0, this.pressure - 28);
    this.ventFlash = 0.8;
    this.steam.push({ x: 472, y: 399, life: 1.1 });
    this.audio.event("vent");
    return true;
  };

  GameEngine.prototype.fail = function (reason) {
    if (this.outcome) return;
    this.outcome = "lose";
    this.reason = reason;
    this.shake = 0.65;
    if (reason.indexOf("collided in the junction") >= 0) {
      for (var i = 0; i < 22; i++) {
        var angle = Math.PI * 2 * i / 22;
        var speed = 80 + (i % 5) * 29;
        this.shards.push({
          x: CONFIG.junctionCenter,
          y: 414,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 48,
          life: 0.85,
          size: 2 + i % 4
        });
      }
    }
    this.audio.event("crash");
  };

  GameEngine.prototype.win = function () {
    if (this.outcome) return;
    this.outcome = "win";
    this.audio.event("win");
  };

  GameEngine.prototype.eddyLocations = function () {
    var locations = [];
    var count = this.features.eddies || 0;
    for (var i = 0; i < count; i++) {
      locations.push({
        x: i === 0 ? 363 + Math.sin(this.time * 0.6) * 24 : 615 + Math.sin(this.time * 0.45 + 1.2) * 22,
        y: i === 0 ? 410 : 376,
        radius: this.features.boss && i === 1 ? 64 + Math.min(42, this.time * 0.45) : 34 + i * 5
      });
    }
    if (this.features.boss) locations.push({ x: this.bossX, y: 408, radius: 68 + Math.min(38, this.time * 0.45), boss: true });
    return locations;
  };

  GameEngine.prototype.eddyMultiplier = function (pod) {
    if (!this.features.eddyBoost) return 1;
    var locations = this.eddyLocations();
    for (var i = 0; i < locations.length; i++) {
      if (Math.abs(locations[i].x - pod.x) < locations[i].radius * 0.78) return 1.4;
    }
    return 1;
  };

  GameEngine.prototype.currentBeltSpeed = function (station) {
    var speed = this.beltSpeed[station];
    for (var i = 0; i < this.pods.length; i++) {
      if (this.pods[i].belt === station) speed = Math.max(speed, this.beltSpeed[station] * this.eddyMultiplier(this.pods[i]));
    }
    return speed;
  };

  GameEngine.prototype.updatePlayer = function (input, dt) {
    var player = this.player;
    var features = this.features;
    this.platforms = makePlatforms(features, this.time);
    if (input.jumpPressed) player.jumpBuffer = CONFIG.jumpBuffer;
    else player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);

    var direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (direction) {
      player.vx += direction * CONFIG.runAcceleration * dt;
      player.vx = Math.max(-CONFIG.maxRunSpeed, Math.min(CONFIG.maxRunSpeed, player.vx));
      player.facing = direction;
    } else {
      var grip = player.onGround ? CONFIG.groundFriction : CONFIG.airFriction;
      if (features.slippery && player.onGround) grip *= 0.3;
      if (player.vx > 0) player.vx = Math.max(0, player.vx - grip * dt);
      else player.vx = Math.min(0, player.vx + grip * dt);
    }

    var oldY = player.y;
    var oldBottom = oldY + CONFIG.playerHeight;
    if (player.onGround) player.coyote = CONFIG.coyoteTime;
    else player.coyote = Math.max(0, player.coyote - dt);
    if (player.jumpBuffer > 0 && player.coyote > 0) {
      player.vy = -CONFIG.jumpSpeed;
      player.onGround = false;
      player.coyote = 0;
      player.jumpBuffer = 0;
      this.audio.event("jump");
    }
    if (!input.jumpHeld && player.vy < -140) {
      player.vy *= Math.pow(0.55, dt * 12);
    }

    if (features.eddyPush) {
      this.eddyLocations().forEach(function (eddy) {
        var dx = player.x + CONFIG.playerWidth / 2 - eddy.x;
        if (Math.abs(dx) < eddy.radius + 22 && Math.abs(player.y + CONFIG.playerHeight / 2 - eddy.y) < eddy.radius + 30) {
          player.vx += Math.sign(dx || 1) * 180 * dt;
        }
      });
    }

    player.vy = Math.min(720, player.vy + CONFIG.gravity * dt);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.onGround = false;
    player.lastPlatform = null;
    var newBottom = player.y + CONFIG.playerHeight;
    for (var i = 0; i < this.platforms.length; i++) {
      var platform = this.platforms[i];
      var overlaps = player.x + CONFIG.playerWidth - 2 > platform.x && player.x + 2 < platform.x + platform.w;
      if (overlaps && player.vy >= 0 && oldBottom <= platform.y + 10 && newBottom >= platform.y) {
        player.y = platform.y - CONFIG.playerHeight;
        player.vy = 0;
        player.onGround = true;
        player.lastPlatform = platform.id;
        if (platform.moving) player.x += (platform.x - (360 + Math.sin((this.time - dt) * 0.82) * 22));
        break;
      }
    }
    var maxX = CONFIG.width - CONFIG.playerWidth;
    if (player.x < 0) { player.x = 0; if (player.vx < 0) player.vx = 0; }
    else if (player.x > maxX) { player.x = maxX; if (player.vx > 0) player.vx = 0; }
    if (Math.abs(player.vx) > 10) player.walkCycle += Math.abs(player.vx) * dt * 0.055;
    if (player.y > 590) this.fail("You fell from the ledges into the retreating tide.");
  };

  GameEngine.prototype.spawnPods = function () {
    while (this.nextSpawn < this.phase.schedule.length && this.phase.schedule[this.nextSpawn].at <= this.time) {
      var event = this.phase.schedule[this.nextSpawn++];
      var isA = event.belt === "A";
      this.pods.push({
        belt: event.belt,
        x: isA ? CONFIG.spawnAX : CONFIG.spawnBX,
        y: isA ? 444 : 385,
        heavy: !!event.heavy,
        age: 0,
        junction: false
      });
      if (event.heavy) {
        this.pressure = Math.min(100, this.pressure + CONFIG.heavyPodPressure);
        this.audio.event("heavy");
      }
    }
  };

  GameEngine.prototype.updatePods = function (dt) {
    var hasA = false;
    var hasB = false;
    ["A", "B"].forEach(function (belt) {
      var targetSpeed = CONFIG.beltBaseSpeed - CONFIG.beltResistanceFactor * this.resistance[belt];
      var difference = targetSpeed - this.beltSpeed[belt];
      this.beltSpeed[belt] += difference * Math.min(1, dt / CONFIG.beltEaseSeconds);
    }, this);
    for (var i = this.pods.length - 1; i >= 0; i--) {
      var pod = this.pods[i];
      pod.age += dt;
      var direction = pod.belt === "A" ? 1 : -1;
      pod.x += direction * this.beltSpeed[pod.belt] * this.eddyMultiplier(pod) * dt;
      pod.junction = Math.abs(pod.x - CONFIG.junctionCenter) <= CONFIG.junctionRadius;
      if (pod.junction && pod.belt === "A") hasA = true;
      if (pod.junction && pod.belt === "B") hasB = true;
      if ((pod.belt === "A" && pod.x >= CONFIG.deliverAX) || (pod.belt === "B" && pod.x <= CONFIG.deliverBX)) {
        this.pods.splice(i, 1);
        this.delivered++;
        this.combo++;
        this.score += 100 + Math.min(5, this.combo - 1) * 25;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;
        var half = Math.ceil(this.phase.quota / 2);
        if (this.delivered === half && half < this.phase.quota) {
          this.objectiveNotice = "HALFWAY TO QUOTA (" + this.delivered + "/" + this.phase.quota + ")";
          this.objectiveNoticeTimer = 2.0;
        } else if (this.delivered === this.phase.quota - 1) {
          this.objectiveNotice = "FINAL SALVAGE POD!";
          this.objectiveNoticeTimer = 2.0;
        }
        if (this.pressure < CONFIG.warningPressure) {
          this.pressure = Math.max(0, this.pressure - 1.2);
        }
        this.audio.event("delivery");
        this.emit("delivery", { delivered: this.delivered, quota: this.phase.quota, combo: this.combo, score: this.score });
        for (var sp = 0; sp < 6; sp++) {
          var ang = -Math.PI * 0.8 + (sp / 5) * Math.PI * 0.6;
          this.shards.push({ x: pod.x, y: 120, vx: Math.cos(ang) * 70, vy: Math.sin(ang) * 70 - 30, life: 0.45, color: "#9ce6d4" });
        }
      }
    }
    if (hasA && hasB) this.fail("Pods from belts A and B collided in the junction.");
  };

  GameEngine.prototype.step = function (input, dt) {
    if (this.outcome || !isFinite(dt) || dt <= 0) return;
    this.time += dt;
    if (this.objectiveNoticeTimer > 0) this.objectiveNoticeTimer = Math.max(0, this.objectiveNoticeTimer - dt);
    this.elapsed += dt;
    this.ventFlash = Math.max(0, this.ventFlash - dt);
    this.shake = Math.max(0, this.shake - dt);
    if (this.steam.length) {
      this.steam = this.steam.filter(function (particle) {
        particle.life -= dt;
        particle.y -= 32 * dt;
        return particle.life > 0;
      });
    }
    if (this.shards.length) {
      if (this.shards.length > 48) this.shards.length = 48;
      this.shards = this.shards.filter(function (shard) {
        shard.life -= dt;
        shard.x += shard.vx * dt;
        shard.y += shard.vy * dt;
        shard.vy += 360 * dt;
        return shard.life > 0;
      });
    }

    this.updatePlayer(input, dt);
    this.spawnPods();
    this.updatePods(dt);

    var pressureDelta = CONFIG.pressureRateFactor *
      (this.resistance.A * this.resistance.A + this.resistance.B * this.resistance.B) -
      CONFIG.pressureRelief;
    if (pressureDelta > 0) pressureDelta *= (1 + this.phase.level * 0.06);
    this.pressure = Math.max(0, Math.min(100, this.pressure + pressureDelta * dt));
    this.peakPressure = Math.max(this.peakPressure, this.pressure);
    if (this.pressure >= this.phase.redline) {
      this.fail("Pressure crossed the " + this.phase.redline + " redline.");
      return;
    }
    if (this.pressure >= CONFIG.warningPressure && !this.warningPlayed) {
      this.audio.event("warning");
      this.warningPlayed = true;
    } else if (this.pressure < CONFIG.warningPressure - 8) {
      this.warningPlayed = false;
    }

    if (this.features.boss) {
      this.bossX = Math.min(832, 636 + this.time * 3.65);
      if (this.bossX >= 832 && this.delivered < this.phase.quota) {
        this.fail("The giant eddy blocked the exit chute before the quota was met.");
        return;
      }
    }
    if (this.delivered >= this.phase.quota) {
      this.win();
      return;
    }
    if (this.time >= this.phase.duration) this.fail("The moon-tide receded before the salvage quota was met.");
  };

  function CampaignApp(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.audio = new AudioSystem();
    this.engine = new GameEngine(this.audio);
    this.state = "title";
    this.menuItems = ["Play", "Instructions", "Settings", "Credits"];
    this.menuIndex = 0;
    this.menuHover = -1;
    this.pauseItems = ["Resume", "Restart", "Main Menu"];
    this.pauseIndex = 0;
    this.screenFade = 1;
    this.selectedLevel = 0;
    this.selectedPhase = 0;
    this.unlocked = 0;
    this.debugUnlock = false;
    this.muted = false;
    this.musicMuted = false;
    this.highContrast = false;
    this.best = {};
    this.achievements = {};
    this.totalDelivered = 0;
    this.achievementToast = "";
    this.achievementToastTimer = 0;
    this.keys = Object.create(null);
    this.justPressed = Object.create(null);
    this.lastFrame = 0;
    this.accumulator = 0;
    this.pointer = { x: 0, y: 0, down: false, dial: null };
    this.lastStarCount = 0;
    this.loadProgress();
    this.loadSettings();
    this.renderer = new GameRenderer(this.ctx, this);
    this.bindInput();
    this.canvas.focus();
    var self = this;
    root.requestAnimationFrame(function (time) { self.frame(time); });
  }

  CampaignApp.prototype.loadProgress = function () {
    try {
      var saved = root.localStorage.getItem("halcyon-rheostat-save");
      if (saved) {
        var data = JSON.parse(saved);
        if (typeof data.unlocked === "number") this.unlocked = Math.max(0, Math.min(PHASES.length - 1, data.unlocked));
        if (data.best && typeof data.best === "object") this.best = data.best;
        if (data.achievements && typeof data.achievements === "object") this.achievements = data.achievements;
        if (typeof data.totalDelivered === "number") this.totalDelivered = Math.max(0, data.totalDelivered);
      }
    } catch (error) {
      this.unlocked = 0;
      this.best = {};
    this.achievements = {};
    this.totalDelivered = 0;
    this.achievementToast = "";
    this.achievementToastTimer = 0;
    }
  };

  CampaignApp.prototype.loadSettings = function () {
    try {
      var raw = root.localStorage.getItem("halcyon-rheostat-settings");
      if (raw) {
        var s = JSON.parse(raw);
        this.muted = !!s.muted;
        this.musicMuted = !!s.musicMuted;
        this.highContrast = !!s.highContrast;
        this.audio.setMuted(this.muted);
        this.audio.setMusicMuted(this.musicMuted);
      }
    } catch (error) {
      // Ignore storage errors
    }
  };

  CampaignApp.prototype.saveSettings = function () {
    try {
      root.localStorage.setItem("halcyon-rheostat-settings", JSON.stringify({
        muted: this.muted,
        musicMuted: this.musicMuted,
        highContrast: this.highContrast
      }));
    } catch (error) {
      // Ignore storage errors
    }
  };

  CampaignApp.prototype.saveProgress = function () {
    try {
      root.localStorage.setItem("halcyon-rheostat-save", JSON.stringify({
        unlocked: this.unlocked,
        best: this.best,
        achievements: this.achievements,
        totalDelivered: this.totalDelivered
      }));
    } catch (error) {
      // Play remains available if storage is disabled or full.
    }
  };

  CampaignApp.prototype.bindInput = function () {
    var self = this;
    this.canvas.addEventListener("keydown", function (event) {
      var key = event.key.toLowerCase();
      if ([" ", "arrowleft", "arrowright", "arrowup", "arrowdown"].indexOf(key) >= 0) event.preventDefault();
      if (!self.keys[key]) self.justPressed[key] = true;
      self.keys[key] = true;
      self.audio.unlock();
      if (key === "m") {
        self.muted = !self.muted;
        self.audio.setMuted(self.muted);
        self.saveSettings();
      } else if (key === "h") {
        self.highContrast = !self.highContrast;
        self.saveSettings();
      } else if (key === "f2") {
        self.debugUnlock = !self.debugUnlock;
      } else if (key === "r" && (self.state === "play" || self.state === "pause" || self.state === "lose" || self.state === "win")) {
        self.startPhase(self.engine.phaseIndex);
      } else if ((key === "p" || key === "escape") && self.state === "play") {
        self.pauseIndex = 0;
        self.state = "pause";
      } else if ((key === "p" || key === "escape") && self.state === "pause") {
        self.state = "play";
      } else if (self.state === "play" && (key === "q" || key === "e" || key === "[" || key === "]")) {
        var station = self.engine.nearestStation();
        if (station) self.engine.changeResistance(station, (key === "e" || key === "]") ? CONFIG.resistanceStep : -CONFIG.resistanceStep);
      } else if (self.state === "play" && key === "f") {
        self.engine.ventPressure();
      } else if (self.state !== "play" && self.state !== "pause" && self.state !== "title" && key === "escape") {
        if (self.state === "intro") self.state = "phases";
        else self.state = self.state === "phases" ? "levels" : "title";
      }
      self.handleScreenKey(key);
    });
    this.canvas.addEventListener("keyup", function (event) {
      self.keys[event.key.toLowerCase()] = false;
    });
    this.canvas.addEventListener("blur", function () {
      self.keys = Object.create(null);
      self.justPressed = Object.create(null);
      if (self.state === "play") self.state = "pause";
    });
    this.canvas.addEventListener("wheel", function (event) {
      if (self.state !== "play") return;
      event.preventDefault();
      var station = self.engine.nearestStation();
      if (station) self.engine.changeResistance(station, event.deltaY < 0 ? CONFIG.resistanceStep : -CONFIG.resistanceStep);
    }, { passive: false });
    this.canvas.addEventListener("pointermove", function (event) {
      self.updatePointer(event);
      if (self.state === "title") {
        self.menuHover = self.hitTestMenu(self.pointer.x, self.pointer.y);
        if (self.menuHover >= 0) self.menuIndex = self.menuHover;
      }
      if (self.pointer.down && self.pointer.dial && self.state === "play") {
        var station = self.pointer.dial;
        var centerX = station === "A" ? 248 : 713;
        var normalized = Math.max(0, Math.min(1, (self.pointer.x - (centerX - 40)) / 80));
        if (Math.abs(self.pointer.x - centerX) < 48 && Math.abs(self.pointer.y - 115) < 48 && self.engine.nearestStation() === station) {
          var target = Math.round(normalized * 20) / 20;
          var diff = target - self.engine.resistance[station];
          if (Math.abs(diff) >= 0.049) self.engine.changeResistance(station, Math.sign(diff) * CONFIG.resistanceStep);
        }
      }
    });
    this.canvas.addEventListener("pointerdown", function (event) {
      self.updatePointer(event);
      self.canvas.focus();
      self.audio.unlock();
      self.pointer.down = true;
      if (self.state === "play") {
        var station = self.pointer.x < 480 ? "A" : "B";
        var centerX = station === "A" ? 248 : 713;
        if (Math.abs(self.pointer.x - centerX) < 48 && Math.abs(self.pointer.y - 115) < 48 && self.engine.nearestStation() === station) {
          self.pointer.dial = station;
        }
      } else if (self.state === "title") {
        var hit = self.hitTestMenu(self.pointer.x, self.pointer.y);
        if (hit >= 0) {
          self.menuIndex = hit;
          self.activateMenuItem(hit);
        }
      } else if (self.state === "instructions" || self.state === "settings" || self.state === "credits") {
        if (self.pointer.x >= 390 && self.pointer.x <= 570 && self.pointer.y >= 448 && self.pointer.y <= 488) {
          self.setState("title");
        } else if (self.state === "settings" && self.pointer.x >= 360 && self.pointer.x <= 600 && self.pointer.y >= 220 && self.pointer.y <= 260) {
          self.muted = !self.muted;
          self.audio.setMuted(self.muted);
          self.saveSettings();
        }
      } else if (self.state === "pause") {
        if (self.pointer.x >= 380 && self.pointer.x <= 580) {
          for (var pi = 0; pi < self.pauseItems.length; pi++) {
            var pTop = 276 + pi * 42;
            if (self.pointer.y >= pTop && self.pointer.y <= pTop + 32) {
              self.pauseIndex = pi;
              self.activatePauseItem(pi);
              break;
            }
          }
        }
      } else if (self.state === "intro") {
        self.startPhase(self.selectedPhase);
      } else if (self.state === "win") {
        self.advanceAfterWin();
      } else if (self.state === "complete") {
        self.state = "levels";
      } else if (self.state === "lose") {
        self.startPhase(self.engine.phaseIndex);
      }
    });
    root.addEventListener("pointerup", function () {
      self.pointer.down = false;
      self.pointer.dial = null;
    });
  };

  CampaignApp.prototype.updatePointer = function (event) {
    var rect = this.canvas.getBoundingClientRect();
    this.pointer.x = (event.clientX - rect.left) * CONFIG.width / rect.width;
    this.pointer.y = (event.clientY - rect.top) * CONFIG.height / rect.height;
  };

  CampaignApp.prototype.setState = function (nextState) {
    this.state = nextState;
    this.screenFade = 0;
  };

  CampaignApp.prototype.hitTestMenu = function (x, y) {
    if (x < 370 || x > 590) return -1;
    for (var i = 0; i < this.menuItems.length; i++) {
      var top = 282 + i * 44;
      if (y >= top && y <= top + 34) return i;
    }
    return -1;
  };

  CampaignApp.prototype.activateMenuItem = function (index) {
    var item = this.menuItems[index];
    if (item === "Play") this.setState("levels");
    else if (item === "Instructions") this.setState("instructions");
    else if (item === "Settings") this.setState("settings");
    else if (item === "Credits") this.setState("credits");
  };

  CampaignApp.prototype.handleScreenKey = function (key) {
    if (this.state === "title") {
      if (key === "arrowup" || key === "w") this.menuIndex = (this.menuIndex + this.menuItems.length - 1) % this.menuItems.length;
      else if (key === "arrowdown" || key === "s") this.menuIndex = (this.menuIndex + 1) % this.menuItems.length;
      else if (key === "enter" || key === " ") this.activateMenuItem(this.menuIndex);
    } else if (this.state === "instructions" || this.state === "settings" || this.state === "credits") {
      if (key === "escape" || key === "enter" || key === " ") this.setState("title");
    } else if (this.state === "levels") {
      if (key === "arrowleft" || key === "a") this.selectedLevel = Math.max(0, this.selectedLevel - 1);
      if (key === "arrowright" || key === "d") this.selectedLevel = Math.min(4, this.selectedLevel + 1);
      if (key === "enter" || key === " ") {
        this.selectedPhase = this.selectedLevel * 6;
        this.state = "phases";
      }
    } else if (this.state === "phases") {
      if (key === "arrowleft" || key === "a") this.selectedPhase = Math.max(this.selectedLevel * 6, this.selectedPhase - 1);
      if (key === "arrowright" || key === "d") this.selectedPhase = Math.min(this.selectedLevel * 6 + 5, this.selectedPhase + 1);
      if (key === "arrowup") this.selectedPhase = Math.max(this.selectedLevel * 6, this.selectedPhase - 3);
      if (key === "arrowdown") this.selectedPhase = Math.min(this.selectedLevel * 6 + 5, this.selectedPhase + 3);
      if (key === "enter" || key === " ") {
        if (this.debugUnlock || this.selectedPhase <= this.unlocked) {
          this.engine.begin(this.selectedPhase);
          this.state = "intro";
        }
      }
    } else if (this.state === "intro" && (key === "enter" || key === " ")) {
      this.startPhase(this.selectedPhase);
    } else if ((this.state === "win" || this.state === "complete") && (key === "enter" || key === " ")) {
      this.advanceAfterWin();
    } else if (this.state === "lose" && (key === "enter" || key === " ")) {
      this.startPhase(this.engine.phaseIndex);
    } else if (this.state === "pause") {
      if (key === "arrowup" || key === "w") this.pauseIndex = (this.pauseIndex + this.pauseItems.length - 1) % this.pauseItems.length;
      else if (key === "arrowdown" || key === "s") this.pauseIndex = (this.pauseIndex + 1) % this.pauseItems.length;
      else if (key === "enter" || key === " ") this.activatePauseItem(this.pauseIndex);
    }
  };

  CampaignApp.prototype.activatePauseItem = function (index) {
    var item = this.pauseItems[index];
    if (item === "Resume") this.state = "play";
    else if (item === "Restart") this.startPhase(this.engine.phaseIndex);
    else if (item === "Main Menu") this.setState("title");
  };

  CampaignApp.prototype.startPhase = function (index) {
    this.selectedPhase = index;
    this.selectedLevel = PHASES[index].level;
    this.engine.begin(index);
    this.state = "play";
    this.lastFrame = 0;
    this.accumulator = 0;
    this.audio.unlock();
  };

  CampaignApp.prototype.computeStars = function () {
    var phase = this.engine.phase;
    var ratio = this.engine.time / phase.duration;
    if (ratio <= 0.58 && this.engine.peakPressure < 58) return 3;
    if (ratio <= 0.82 && this.engine.peakPressure < 72) return 2;
    return 1;
  };

  CampaignApp.prototype.unlockAchievement = function (id, title) {
    if (this.achievements[id]) return;
    this.achievements[id] = true;
    this.achievementToast = "ACHIEVEMENT: " + title;
    this.achievementToastTimer = 3.0;
  };

  CampaignApp.prototype.finishWin = function () {
    var index = this.engine.phaseIndex;
    var stars = this.computeStars();
    var timeBonus = Math.max(0, Math.round((this.engine.phase.duration - this.engine.time) * 15));
    var pressureBonus = Math.max(0, Math.round((100 - this.engine.peakPressure) * 4));
    this.engine.score += timeBonus + pressureBonus;
    this.totalDelivered += this.engine.delivered;
    this.unlockAchievement("first_shift", "First Shift");
    if (this.engine.peakPressure < 50) this.unlockAchievement("cool_headed", "Cool Headed");
    if (this.engine.maxCombo >= 5) this.unlockAchievement("combo_master", "Flow State");
    if (stars >= 3) this.unlockAchievement("three_star", "Master Engineer");
    this.lastStarCount = stars;
    var old = this.best[PHASES[index].id];
    if (!old || stars > old.stars || (stars === old.stars && this.engine.score > (old.score || 0))) {
      this.best[PHASES[index].id] = { stars: stars, time: this.engine.time, score: this.engine.score };
    }
    this.unlocked = Math.max(this.unlocked, Math.min(PHASES.length - 1, index + 1));
    this.saveProgress();
    this.state = index === PHASES.length - 1 ? "complete" : "win";
  };

  CampaignApp.prototype.advanceAfterWin = function () {
    if (this.engine.phaseIndex >= PHASES.length - 1) {
      this.state = "levels";
      return;
    }
    this.selectedPhase = this.engine.phaseIndex + 1;
    this.engine.begin(this.selectedPhase);
    this.state = "intro";
  };

  CampaignApp.prototype.frame = function (timestamp) {
    if (!this.lastFrame) this.lastFrame = timestamp;
    var elapsed = Math.min(0.1, (timestamp - this.lastFrame) / 1000);
    this.lastFrame = timestamp;
    if (this.state === "play") {
      this.accumulator += elapsed;
      var input = {
        left: this.keys.a || this.keys.arrowleft,
        right: this.keys.d || this.keys.arrowright,
        jumpPressed: this.justPressed[" "] || this.justPressed.w || this.justPressed.arrowup,
        jumpHeld: !!(this.keys[" "] || this.keys.w || this.keys.arrowup)
      };
      while (this.accumulator >= CONFIG.fixedStep) {
        this.engine.step(input, CONFIG.fixedStep);
        input.jumpPressed = false;
        this.accumulator -= CONFIG.fixedStep;
        if (this.engine.outcome) {
          if (this.engine.outcome === "win") this.finishWin();
          else this.state = "lose";
          this.accumulator = 0;
          break;
        }
      }
    }
    this.justPressed = Object.create(null);
    this.renderer.draw(this);
    var self = this;
    root.requestAnimationFrame(function (nextTime) { self.frame(nextTime); });
  };

  function runCampaignSimulationTest() {
    var audioStub = { event: function () {} };
    var results = [];
    for (var index = 0; index < PHASES.length; index++) {
      var engine = new GameEngine(audioStub);
      engine.begin(index);
      var toB = 0;
      while (toB < 600 && engine.nearestStation() !== "B" && !engine.outcome) {
        var x = engine.player.x;
        var jump = engine.player.onGround && ((x > 300 && x < 350) || (x > 505 && x < 540));
        engine.step({ left: false, right: true, jumpPressed: jump }, CONFIG.fixedStep);
        toB++;
      }
      var reachedB = engine.nearestStation() === "B";
      var adjustedB = reachedB && engine.changeResistance("B", CONFIG.resistanceStep);
      var toA = 0;
      while (toA < 600 && engine.nearestStation() !== "A" && !engine.outcome) {
        engine.step({ left: true, right: false, jumpPressed: false }, CONFIG.fixedStep);
        toA++;
      }
      var reachedA = engine.nearestStation() === "A";
      var remaining = Math.ceil(PHASES[index].duration / CONFIG.fixedStep);
      while (!engine.outcome && remaining-- > 0) {
        engine.step({ left: false, right: false, jumpPressed: false }, CONFIG.fixedStep);
      }
      if (!reachedB || !adjustedB || !reachedA || engine.outcome !== "win") {
        throw new Error("Campaign simulation failed at phase " + PHASES[index].id + ": " + (engine.reason || "station route or quota incomplete."));
      }
      results.push({
        phase: PHASES[index].id,
        walkedToB: true,
        adjustedB: true,
        walkedToA: true,
        delivered: engine.delivered,
        quota: PHASES[index].quota,
        seconds: Math.round(engine.time * 100) / 100
      });
    }
    if (results.length !== 30) throw new Error("Campaign simulation expected 30 phases; found " + results.length + ".");
    return { passed: true, phases: results.length, results: results };
  }

  root.HalcyonGameEngine = GameEngine;
  root.runHalcyonSimulationTest = runCampaignSimulationTest;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { GameEngine: GameEngine, makePlatforms: makePlatforms, runCampaignSimulationTest: runCampaignSimulationTest };
  }
  if (typeof document !== "undefined") {
    root.addEventListener("load", function () {
      var canvas = document.getElementById("game");
      if (!canvas) throw new Error("Missing #game canvas.");
      root.halcyonApp = new CampaignApp(canvas);
    });
  }
}(typeof window !== "undefined" ? window : globalThis));
