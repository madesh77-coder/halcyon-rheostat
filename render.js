(function (root) {
  "use strict";

  var palettes = {
    sheltered: { sky: "#102638", far: "#193949", cliff: "#25454b", water: "#164858", foam: "#9bc8ca", rock: "#33494a", wood: "#665440", glow: "#82d8c8" },
    current: { sky: "#112b36", far: "#19444a", cliff: "#255455", water: "#14515a", foam: "#7ce0d3", rock: "#34504c", wood: "#705b43", glow: "#8af1d9" },
    eddy: { sky: "#211f3a", far: "#343957", cliff: "#454364", water: "#284958", foam: "#c5a7ed", rock: "#49475a", wood: "#705b56", glow: "#c19cff" },
    ebb: { sky: "#352b31", far: "#524148", cliff: "#655153", water: "#29505a", foam: "#e1c38f", rock: "#61534c", wood: "#816448", glow: "#ffc978" },
    finale: { sky: "#332638", far: "#533746", cliff: "#664451", water: "#293f58", foam: "#ffc29b", rock: "#5b494b", wood: "#825c4c", glow: "#ffb27b" }
  };

  function Renderer(ctx, app) {
    this.ctx = ctx;
    this.app = app;
    this.width = CONFIG.width;
    this.height = CONFIG.height;
    this.clock = 0;
    this.shardEngine = null;
    this.shardStart = 0;
    this.stars = [];
    for (var i = 0; i < 80; i++) {
      this.stars.push({ x: (i * 197 + 43) % this.width, y: (i * 71 + 19) % 205, size: 0.6 + (i % 5) * 0.28, phase: i * 0.81 });
    }
  }

  Renderer.prototype.draw = function (app) {
    var ctx = this.ctx;
    this.clock += 1 / 60;
    var phase = app.state === "intro" ? PHASES[app.selectedPhase] : (app.engine.phase || PHASES[0]);
    var palette = palettes[LEVELS[phase.level].mood];
    ctx.save();
    ctx.clearRect(0, 0, this.width, this.height);
    if (app.state === "play" || app.state === "pause" || app.state === "win" || app.state === "lose" || app.state === "complete") {
      this.drawWorld(app, palette);
      this.drawHud(app, palette);
    } else {
      this.drawWorld(app, palette);
      this.drawTitleCard(app, palette);
    }
    if (app.state === "instructions" || app.state === "settings" || app.state === "credits") {
      this.drawSubScreen(app, palette);
    } else if (app.state !== "play" && app.state !== "title" && app.state !== "levels" && app.state !== "phases") {
      this.drawOverlay(app, palette);
    } else if (app.state === "levels" || app.state === "phases") {
      this.drawSelection(app, palette);
    }
    if (app.screenFade < 1) {
      app.screenFade = Math.min(1, app.screenFade + 0.08);
      ctx.fillStyle = "rgba(4,12,20," + (1 - app.screenFade).toFixed(2) + ")";
      ctx.fillRect(0, 0, this.width, this.height);
    }
    if (app.achievementToastTimer > 0 && app.achievementToast) {
      app.achievementToastTimer = Math.max(0, app.achievementToastTimer - 0.016);
      ctx.fillStyle = "rgba(18,38,48,.92)";
      ctx.fillRect(320, 14, 320, 30);
      ctx.strokeStyle = "#f0dfb6";
      ctx.strokeRect(320.5, 14.5, 319, 29);
      ctx.fillStyle = "#f0dfb6";
      ctx.font = "bold 11px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.fillText(app.achievementToast, 480, 33);
      ctx.textAlign = "left";
    }
    ctx.restore();
  };

  Renderer.prototype.drawWorld = function (app, palette) {
    var ctx = this.ctx;
    var engine = app.engine;
    var phase = engine.phase;
    var features = phase.features || {};
    var shake = engine.shake > 0 ? (Math.random() - 0.5) * engine.shake * 14 : 0;
    ctx.save();
    ctx.translate(shake, engine.shake > 0 ? (Math.random() - 0.5) * engine.shake * 8 : 0);
    var sky = ctx.createLinearGradient(0, 0, 0, 540);
    sky.addColorStop(0, palette.sky);
    sky.addColorStop(0.57, "#152b36");
    sky.addColorStop(1, "#071923");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 960, 540);
    this.drawMoon(palette);
    this.drawStars();
    this.drawCliffs(palette);
    this.drawWater(palette, features.ebb ? Math.min(1, engine.time / phase.duration) : 0);
    var beam = ctx.createLinearGradient(754, 150, 754, 470);
    beam.addColorStop(0, "rgba(228,242,226,.06)");
    beam.addColorStop(1, "rgba(228,242,226,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(720, 148);
    ctx.lineTo(788, 148);
    ctx.lineTo(848, 470);
    ctx.lineTo(660, 470);
    ctx.closePath();
    ctx.fill();
    this.drawSeaweed(palette);
    this.drawBelts(engine, palette);
    this.drawEddies(engine, palette);
    this.drawPlatforms(engine, palette);
    this.drawStations(engine, palette);
    this.drawPods(engine, palette);
    this.drawShards(engine);
    this.drawEngineer(engine, palette);
    if (features.boss) this.drawBoss(engine, palette);
    this.drawAtmosphere(palette);
    if (app.achievementToastTimer > 0 && app.achievementToast) {
      app.achievementToastTimer = Math.max(0, app.achievementToastTimer - 0.016);
      ctx.fillStyle = "rgba(18,38,48,.92)";
      ctx.fillRect(320, 14, 320, 30);
      ctx.strokeStyle = "#f0dfb6";
      ctx.strokeRect(320.5, 14.5, 319, 29);
      ctx.fillStyle = "#f0dfb6";
      ctx.font = "bold 11px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.fillText(app.achievementToast, 480, 33);
      ctx.textAlign = "left";
    }
    ctx.restore();
  };

  Renderer.prototype.drawMoon = function (palette) {
    var ctx = this.ctx;
    var moonGlow = ctx.createRadialGradient(754, 116, 10, 754, 116, 142);
    moonGlow.addColorStop(0, "rgba(224,241,222,.18)");
    moonGlow.addColorStop(1, "rgba(224,241,222,0)");
    ctx.fillStyle = moonGlow;
    ctx.fillRect(610, 0, 290, 270);
    ctx.fillStyle = "#e7e6d0";
    ctx.beginPath();
    ctx.arc(754, 112, 37, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = palette.sky;
    [[-9, -11, 6], [12, 4, 4], [-2, 15, 5], [17, -14, 3]].forEach(function (crater) {
      ctx.beginPath();
      ctx.arc(754 + crater[0], 112 + crater[1], crater[2], 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    var reflection = ctx.createLinearGradient(0, 147, 0, 380);
    reflection.addColorStop(0, "rgba(222,232,199,.19)");
    reflection.addColorStop(1, "rgba(222,232,199,0)");
    ctx.fillStyle = reflection;
    for (var i = 0; i < 14; i++) {
      var width = 17 + Math.sin(this.clock * 1.8 + i) * 10;
      var y = 160 + i * 13;
      ctx.fillRect(754 - width / 2 + Math.sin(this.clock + i) * 22, y, width, 2);
    }
  };

  Renderer.prototype.drawStars = function () {
    var ctx = this.ctx;
    this.stars.forEach(function (star) {
      ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(this.clock * 1.6 + star.phase));
      ctx.fillStyle = "#d8ece6";
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }, this);
    ctx.globalAlpha = 1;
  };

  Renderer.prototype.drawCliffs = function (palette) {
    var ctx = this.ctx;
    ctx.fillStyle = palette.far;
    ctx.beginPath();
    ctx.moveTo(0, 305);
    ctx.lineTo(100, 222); ctx.lineTo(172, 251); ctx.lineTo(252, 183); ctx.lineTo(342, 264);
    ctx.lineTo(421, 229); ctx.lineTo(515, 279); ctx.lineTo(589, 214); ctx.lineTo(690, 268);
    ctx.lineTo(776, 208); ctx.lineTo(856, 261); ctx.lineTo(960, 225); ctx.lineTo(960, 464);
    ctx.lineTo(0, 464);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = palette.cliff;
    ctx.beginPath();
    ctx.moveTo(0, 351); ctx.lineTo(73, 300); ctx.lineTo(153, 326); ctx.lineTo(222, 279);
    ctx.lineTo(309, 352); ctx.lineTo(395, 317); ctx.lineTo(471, 362); ctx.lineTo(564, 300);
    ctx.lineTo(654, 346); ctx.lineTo(732, 286); ctx.lineTo(824, 345); ctx.lineTo(900, 301);
    ctx.lineTo(960, 336); ctx.lineTo(960, 462); ctx.lineTo(0, 462);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = "#d4d7ba";
    ctx.lineWidth = 2;
    for (var i = 0; i < 8; i++) {
      var x = 70 + i * 119;
      ctx.beginPath();
      ctx.moveTo(x, 335 + (i % 3) * 8);
      ctx.lineTo(x + 24, 328 + (i % 3) * 8);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  Renderer.prototype.drawWater = function (palette, ebb) {
    var ctx = this.ctx;
    var baseY = 480 + ebb * 36;
    var water = ctx.createLinearGradient(0, baseY, 0, 540);
    water.addColorStop(0, "#20596a");
    water.addColorStop(0.3, "#103949");
    water.addColorStop(1, "#071b2a");
    ctx.fillStyle = water;
    ctx.fillRect(0, baseY, 960, 540 - baseY);
    ctx.strokeStyle = "rgba(145,222,210,.32)";
    ctx.lineWidth = 1;
    for (var row = 0; row < 7; row++) {
      var y = baseY + 9 + row * 10;
      ctx.beginPath();
      for (var x = 0; x <= 960; x += 24) {
        var waveY = y + Math.sin(x * 0.026 + this.clock * 1.5 + row) * (2 + row * 0.25);
        if (x === 0) ctx.moveTo(x, waveY);
        else ctx.lineTo(x, waveY);
      }
      ctx.stroke();
    }
    for (var i = 0; i < 28; i++) {
      var xPos = (i * 73 + this.clock * (12 + i % 4 * 3)) % 1000;
      var yPos = baseY + 12 + (i * 19) % Math.max(22, 540 - baseY - 12);
      ctx.globalAlpha = 0.16 + 0.12 * Math.sin(this.clock * 2 + i);
      ctx.fillStyle = palette.foam;
      ctx.fillRect(xPos, yPos, 8 + i % 5 * 3, 1);
    }
    ctx.globalAlpha = 1;
    if (ebb > 0) {
      ctx.fillStyle = "rgba(230,197,143,.55)";
      ctx.fillRect(0, baseY - 1, 960, 2);
    }
  };

  Renderer.prototype.drawSeaweed = function (palette) {
    var ctx = this.ctx;
    for (var group = 0; group < 7; group++) {
      var x = group * 151 + 32;
      var baseY = 465 - (group % 2) * 14;
      for (var stalk = 0; stalk < 3; stalk++) {
        ctx.strokeStyle = group % 2 ? "#52775f" : "#436f67";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + stalk * 7, baseY);
        ctx.quadraticCurveTo(x + stalk * 7 + Math.sin(this.clock + group) * 8, baseY - 22, x + stalk * 7 + Math.sin(this.clock * 0.8 + stalk) * 12, baseY - 43 - stalk * 6);
        ctx.stroke();
      }
    }
  };

  Renderer.prototype.drawBelts = function (engine, palette) {
    var ctx = this.ctx;
    var paths = [
      { belt: "A", x1: 204, x2: 480, y: 446 },
      { belt: "B", x1: 756, x2: 480, y: 384 }
    ];
    paths.forEach(function (path) {
      var resistance = engine.resistance[path.belt];
      var coilAlpha = 0.15 + resistance * 0.68;
      ctx.fillStyle = "rgba(8,17,20,.78)";
      ctx.fillRect(Math.min(path.x1, path.x2), path.y - 9, Math.abs(path.x2 - path.x1), 18);
      for (var x = Math.min(path.x1, path.x2) + 10; x < Math.max(path.x1, path.x2); x += 23) {
        var rollerX = x + (engine.time * engine.beltSpeed[path.belt] * 0.08) % 23;
        ctx.fillStyle = "#9c8b67";
        ctx.beginPath();
        ctx.arc(rollerX, path.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(15,23,26,.75)";
        ctx.beginPath();
        ctx.moveTo(rollerX, path.y - 3);
        ctx.lineTo(rollerX, path.y + 3);
        ctx.stroke();
      }
      ctx.strokeStyle = palette.glow;
      ctx.globalAlpha = 0.22 + resistance * 0.6 + 0.08 * Math.sin(engine.time * 6);
      ctx.lineWidth = 2 + resistance * 2;
      ctx.beginPath();
      ctx.moveTo(path.x1, path.y - 11);
      ctx.lineTo(path.x2, path.y - 11);
      ctx.stroke();
      ctx.globalAlpha = 1;
      for (var coil = 0; coil < 4; coil++) {
        var cx = path.x1 + (path.x2 - path.x1) * (0.25 + coil * 0.15);
        ctx.strokeStyle = "rgba(247,175,95," + coilAlpha + ")";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, path.y - 12, 8 + resistance * 3, 0.3, Math.PI * 1.7);
        ctx.stroke();
      }
      ctx.fillStyle = "#d1d2b9";
      ctx.font = "700 10px Trebuchet MS";
      ctx.fillText(path.belt, path.x1 + (path.x2 - path.x1) * 0.48, path.y + 20);
    });
    ctx.fillStyle = "rgba(231,214,164,.08)";
    ctx.beginPath();
    ctx.arc(480, 415, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(233,214,163,.45)";
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.arc(480, 415, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#bdad7b";
    ctx.font = "9px Trebuchet MS";
    ctx.fillText("MERGE", 463, 417);
  };

  Renderer.prototype.drawEddies = function (engine, palette) {
    var ctx = this.ctx;
    engine.eddyLocations().forEach(function (eddy, index) {
      ctx.save();
      ctx.translate(eddy.x, eddy.y);
      ctx.rotate(engine.time * (index % 2 ? -0.75 : 0.65));
      var radius = eddy.radius;
      var gradient = ctx.createRadialGradient(0, 0, 3, 0, 0, radius);
      gradient.addColorStop(0, "rgba(16,26,42,.68)");
      gradient.addColorStop(0.62, "rgba(93,169,180,.14)");
      gradient.addColorStop(1, "rgba(174,217,207,0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = eddy.boss ? "rgba(255,176,132,.72)" : "rgba(192,225,222,.62)";
      ctx.lineWidth = eddy.boss ? 3 : 1.6;
      for (var swirl = 0; swirl < 3; swirl++) {
        ctx.beginPath();
        ctx.arc(0, 0, radius * (0.35 + swirl * 0.2), 0.3 + swirl, Math.PI * 1.65 + swirl);
        ctx.stroke();
      }
      if (app.achievementToastTimer > 0 && app.achievementToast) {
      app.achievementToastTimer = Math.max(0, app.achievementToastTimer - 0.016);
      ctx.fillStyle = "rgba(18,38,48,.92)";
      ctx.fillRect(320, 14, 320, 30);
      ctx.strokeStyle = "#f0dfb6";
      ctx.strokeRect(320.5, 14.5, 319, 29);
      ctx.fillStyle = "#f0dfb6";
      ctx.font = "bold 11px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.fillText(app.achievementToast, 480, 33);
      ctx.textAlign = "left";
    }
    ctx.restore();
    });
  };

  Renderer.prototype.drawPlatforms = function (engine, palette) {
    var ctx = this.ctx;
    engine.platforms.forEach(function (platform) {
      if (platform.kind === "rock") {
        ctx.fillStyle = palette.rock;
        ctx.beginPath();
        ctx.moveTo(platform.x, platform.y + 7);
        ctx.lineTo(platform.x + 14, platform.y);
        ctx.lineTo(platform.x + platform.w - 8, platform.y);
        ctx.lineTo(platform.x + platform.w, platform.y + 13);
        ctx.lineTo(platform.x + platform.w, platform.y + platform.h + 12);
        ctx.lineTo(platform.x, platform.y + platform.h + 12);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = engine.features.slippery ? "rgba(138,224,212,.72)" : "rgba(201,211,183,.55)";
        ctx.lineWidth = engine.features.slippery ? 2.5 : 2;
        ctx.beginPath();
        ctx.moveTo(platform.x + 8, platform.y + 2);
        ctx.lineTo(platform.x + platform.w - 10, platform.y + 2);
        ctx.stroke();
        for (var crack = 0; crack < Math.floor(platform.w / 96); crack++) {
          var cx = platform.x + 44 + crack * 96;
          ctx.strokeStyle = "rgba(14,29,32,.32)";
          ctx.beginPath();
          ctx.moveTo(cx, platform.y + 16);
          ctx.lineTo(cx + 7, platform.y + 23);
          ctx.lineTo(cx + 2, platform.y + 28);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = palette.wood;
        ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
        ctx.fillStyle = "rgba(229,201,146,.55)";
        ctx.fillRect(platform.x, platform.y, platform.w, 3);
        for (var plank = 0; plank < platform.w / 27; plank++) {
          ctx.strokeStyle = "rgba(28,27,26,.34)";
          ctx.beginPath();
          ctx.moveTo(platform.x + plank * 27, platform.y + 4);
          ctx.lineTo(platform.x + plank * 27, platform.y + platform.h);
          ctx.stroke();
        }
      }
      ctx.fillStyle = "rgba(182,220,206,.24)";
      ctx.fillRect(platform.x + 12, platform.y + 5, Math.min(42, platform.w * 0.16), 1);
    });
  };

  Renderer.prototype.drawStations = function (engine, palette) {
    var ctx = this.ctx;
    var app = this.app;
    [["A", 204, 460], ["B", 680, engine.features.highLedges ? 374 : 390]].forEach(function (station) {
      var name = station[0];
      var x = station[1];
      var y = station[2];
      var near = engine.nearestStation() === name;
      ctx.fillStyle = "#182b31";
      ctx.fillRect(x - 19, y - 28, 38, 26);
      ctx.fillStyle = "#8c7652";
      ctx.fillRect(x - 17, y - 29, 34, 4);
      ctx.fillStyle = "#c8a05f";
      ctx.fillRect(x - 13, y - 23, 26, 3);
      var locked = engine.isStationLocked(name);
      ctx.strokeStyle = locked ? "#ff8b6a" : palette.glow;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y - 13, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.save();
      ctx.translate(x, y - 13);
      ctx.rotate(-2.2 + engine.resistance[name] * 2.9);
      ctx.strokeStyle = "#f4d68a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(7, 0);
      ctx.stroke();
      if (app.achievementToastTimer > 0 && app.achievementToast) {
      app.achievementToastTimer = Math.max(0, app.achievementToastTimer - 0.016);
      ctx.fillStyle = "rgba(18,38,48,.92)";
      ctx.fillRect(320, 14, 320, 30);
      ctx.strokeStyle = "#f0dfb6";
      ctx.strokeRect(320.5, 14.5, 319, 29);
      ctx.fillStyle = "#f0dfb6";
      ctx.font = "bold 11px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.fillText(app.achievementToast, 480, 33);
      ctx.textAlign = "left";
    }
    ctx.restore();
      ctx.fillStyle = "#e7d6a5";
      ctx.font = "bold 11px Trebuchet MS";
      ctx.fillText(name, x - 3, y - 33);
      if (near && app.state === "play") {
        ctx.fillStyle = "rgba(5,15,20,.82)";
        ctx.fillRect(x - 49, y - 65, 98, 19);
        ctx.fillStyle = locked ? "#ffb08d" : "#d3e2d4";
        ctx.font = "10px Trebuchet MS";
        ctx.textAlign = "center";
        ctx.fillText(locked ? "DIAL STUCK" : "Q  LOWER   E  RAISE", x, y - 52);
        ctx.textAlign = "left";
      }
    });
    if (engine.features.vent) {
      var xValve = 472;
      ctx.fillStyle = engine.ventFlash > 0 ? "#9de9d4" : "#b98e54";
      ctx.fillRect(xValve - 7, 395, 14, 23);
      ctx.strokeStyle = "#e4c47d";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(xValve, 394, 10, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#e9c57c";
      ctx.font = "9px Trebuchet MS";
      ctx.fillText("RELIEF", xValve - 16, 430);
      if (engine.nearVent() && app.state === "play") {
        ctx.fillStyle = "#f0d7a4";
        ctx.font = "10px Trebuchet MS";
        ctx.fillText("F  BLEED PRESSURE", xValve - 51, 377);
      }
    }
  };

  Renderer.prototype.drawPods = function (engine, palette) {
    var ctx = this.ctx;
    engine.pods.forEach(function (pod) {
      var bob = Math.sin(engine.time * 6 + pod.x * 0.03) * 2;
      ctx.save();
      ctx.translate(pod.x, pod.y + bob);
      ctx.fillStyle = pod.heavy ? "rgba(246,180,118,.2)" : "rgba(154,232,227,.2)";
      ctx.beginPath();
      ctx.ellipse(0, 0, pod.heavy ? 17 : 13, pod.heavy ? 14 : 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pod.heavy ? "rgba(236,177,125,.53)" : "rgba(163,231,231,.55)";
      ctx.strokeStyle = pod.heavy ? "#f2c08a" : "#d0f0e9";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-7, -9);
      ctx.lineTo(6, -9);
      ctx.lineTo(12, 0);
      ctx.lineTo(7, 9);
      ctx.lineTo(-7, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.8)";
      ctx.beginPath();
      ctx.moveTo(-4, -6);
      ctx.lineTo(3, -6);
      ctx.stroke();
      if (app.achievementToastTimer > 0 && app.achievementToast) {
      app.achievementToastTimer = Math.max(0, app.achievementToastTimer - 0.016);
      ctx.fillStyle = "rgba(18,38,48,.92)";
      ctx.fillRect(320, 14, 320, 30);
      ctx.strokeStyle = "#f0dfb6";
      ctx.strokeRect(320.5, 14.5, 319, 29);
      ctx.fillStyle = "#f0dfb6";
      ctx.font = "bold 11px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.fillText(app.achievementToast, 480, 33);
      ctx.textAlign = "left";
    }
    ctx.restore();
    });
  };

  Renderer.prototype.drawShards = function (engine) {
    if (!engine.shards.length) return;
    if (this.shardEngine !== engine) {
      this.shardEngine = engine;
      this.shardStart = this.clock;
    }
    var ctx = this.ctx;
    var age = Math.min(0.85, this.clock - this.shardStart);
    engine.shards.forEach(function (shard) {
      var x = shard.x + shard.vx * age;
      var y = shard.y + shard.vy * age + 180 * age * age;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(age * shard.vx * 0.025);
      ctx.globalAlpha = Math.max(0, 1 - age / 0.85);
      ctx.fillStyle = "#bfece4";
      ctx.strokeStyle = "#f4d18c";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-shard.size, shard.size);
      ctx.lineTo(0, -shard.size * 1.6);
      ctx.lineTo(shard.size * 1.4, shard.size);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (app.achievementToastTimer > 0 && app.achievementToast) {
      app.achievementToastTimer = Math.max(0, app.achievementToastTimer - 0.016);
      ctx.fillStyle = "rgba(18,38,48,.92)";
      ctx.fillRect(320, 14, 320, 30);
      ctx.strokeStyle = "#f0dfb6";
      ctx.strokeRect(320.5, 14.5, 319, 29);
      ctx.fillStyle = "#f0dfb6";
      ctx.font = "bold 11px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.fillText(app.achievementToast, 480, 33);
      ctx.textAlign = "left";
    }
    ctx.restore();
    });
    ctx.globalAlpha = 1;
  };

  Renderer.prototype.drawEngineer = function (engine, palette) {
    var ctx = this.ctx;
    var p = engine.player;
    var x = p.x + CONFIG.playerWidth / 2;
    var idleBob = (p.onGround && Math.abs(p.vx) < 10) ? Math.sin(engine.time * 3.2) * 1.1 : 0;
    var y = p.y + idleBob;
    var step = p.onGround ? Math.sin(p.walkCycle) * Math.min(5, Math.abs(p.vx) / 35) : -3;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(p.facing, 1);
    ctx.fillStyle = "rgba(2,10,14,.32)";
    ctx.beginPath();
    ctx.ellipse(0, CONFIG.playerHeight + 3, 14, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#263a42";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4, 23); ctx.lineTo(-6 + step, 32);
    ctx.moveTo(4, 23); ctx.lineTo(7 - step, 32);
    ctx.stroke();
    ctx.fillStyle = "#b67349";
    ctx.fillRect(-8, 11, 16, 14);
    ctx.fillStyle = "#e0b26f";
    ctx.fillRect(-8, 13, 16, 3);
    ctx.strokeStyle = "#d5a570";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-7, 14); ctx.lineTo(-11, 21 + step * 0.3);
    ctx.moveTo(7, 14); ctx.lineTo(11, 19 - step * 0.3);
    ctx.stroke();
    ctx.fillStyle = "#d9b48b";
    ctx.beginPath();
    ctx.arc(0, 7, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e4c45f";
    ctx.beginPath();
    ctx.ellipse(0, 3, 11, 4, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-10, 2, 20, 3);
    ctx.fillStyle = "#d9f4d7";
    ctx.fillRect(2, 6, 2, 2);
    if (app.achievementToastTimer > 0 && app.achievementToast) {
      app.achievementToastTimer = Math.max(0, app.achievementToastTimer - 0.016);
      ctx.fillStyle = "rgba(18,38,48,.92)";
      ctx.fillRect(320, 14, 320, 30);
      ctx.strokeStyle = "#f0dfb6";
      ctx.strokeRect(320.5, 14.5, 319, 29);
      ctx.fillStyle = "#f0dfb6";
      ctx.font = "bold 11px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.fillText(app.achievementToast, 480, 33);
      ctx.textAlign = "left";
    }
    ctx.restore();
  };

  Renderer.prototype.drawBoss = function (engine, palette) {
    var ctx = this.ctx;
    var radius = 54 + Math.min(36, engine.time * 0.42);
    var x = engine.bossX;
    var glow = ctx.createRadialGradient(x, 414, 5, x, 414, radius * 1.7);
    glow.addColorStop(0, "rgba(230,107,94,.32)");
    glow.addColorStop(1, "rgba(230,107,94,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, 414, radius * 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(252,170,135,.86)";
    ctx.lineWidth = 4;
    for (var i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(x, 414, radius * (0.48 + i * 0.15), engine.time * 0.7 + i, engine.time * 0.7 + i + Math.PI * 1.45);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,196,144,.85)";
    ctx.font = "bold 10px Trebuchet MS";
    ctx.fillText("EXIT CHUTE", 822, 418);
  };

  Renderer.prototype.drawAtmosphere = function (palette) {
    var ctx = this.ctx;
    for (var i = 0; i < 18; i++) {
      var x = (i * 109 + this.clock * (9 + i % 3 * 3)) % 980;
      var y = 270 + (i * 37) % 150 + Math.sin(this.clock + i) * 4;
      ctx.globalAlpha = 0.16 + (i % 4) * 0.04;
      ctx.fillStyle = i % 3 ? "#d9eee1" : palette.glow;
      ctx.beginPath();
      ctx.arc(x, y, i % 4 === 0 ? 2 : 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    var vignette = ctx.createRadialGradient(480, 245, 180, 480, 270, 570);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(2,9,15,.36)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, 960, 540);
  };

  Renderer.prototype.drawHud = function (app, palette) {
    var ctx = this.ctx;
    var engine = app.engine;
    var phase = engine.phase;
    ctx.fillStyle = "rgba(5,16,24,.82)";
    ctx.fillRect(16, 14, 372, 62);
    ctx.strokeStyle = "rgba(195,216,197,.18)";
    ctx.strokeRect(16.5, 14.5, 371, 61);
    ctx.fillStyle = palette.tint || LEVELS[phase.level].tint;
    ctx.font = "bold 18px Trebuchet MS";
    ctx.fillText(phase.id, 29, 39);
    ctx.fillStyle = "#eff0d9";
    ctx.font = "bold 14px Trebuchet MS";
    ctx.fillText(LEVELS[phase.level].name, 76, 38);
    ctx.fillStyle = "#9db4b1";
    ctx.font = "11px Trebuchet MS";
    ctx.fillText(phase.title, 30, 59);

    var remaining = Math.max(0, phase.duration - engine.time);
    ctx.fillStyle = "rgba(5,16,24,.82)";
    ctx.fillRect(750, 14, 194, 62);
    ctx.strokeStyle = "rgba(195,216,197,.18)";
    ctx.strokeRect(750.5, 14.5, 193, 61);
    ctx.fillStyle = "#c5d5c6";
    ctx.font = "10px Trebuchet MS";
    ctx.fillText("SALVAGE", 766, 32);
    ctx.fillStyle = "#e9e1c4";
    ctx.font = "bold 18px Trebuchet MS";
    ctx.fillText(engine.delivered + " / " + phase.quota, 765, 53);
    var quotaRatio = Math.max(0, Math.min(1, engine.delivered / Math.max(1, phase.quota)));
    ctx.fillStyle = "rgba(255,255,255,.1)";
    ctx.fillRect(765, 61, 86, 5);
    ctx.fillStyle = palette.glow;
    ctx.fillRect(765, 61, Math.round(86 * quotaRatio), 5);
    ctx.fillStyle = remaining < 15 ? "#f09986" : "#a9c1ba";
    ctx.font = "bold 17px Trebuchet MS";
    ctx.fillText(this.formatTime(remaining), 872, 53);
    ctx.fillStyle = "#8ba6a4";
    ctx.font = "9px Trebuchet MS";
    ctx.fillText("TIME", 879, 32);
    ctx.fillStyle = app.muted ? "#e38c7e" : "#89b7ad";
    ctx.font = "bold 9px Trebuchet MS";
    ctx.fillText(app.muted ? "SOUND: OFF" : "SOUND: ON", 872, 68);

    this.drawGauge(engine, palette);
    this.drawDial(engine, "A", 248, 115, palette);
    this.drawDial(engine, "B", 713, 115, palette);
    this.drawTimeline(engine, palette);
    ctx.fillStyle = "rgba(4,14,20,.78)";
    ctx.fillRect(269, 483, 422, 34);
    ctx.strokeStyle = (engine.nearestStation() || (engine.features.vent && engine.nearVent())) ? palette.glow : "rgba(182,211,203,.2)";
    ctx.strokeRect(269.5, 483.5, 421, 33);
    ctx.fillStyle = (engine.nearestStation() || (engine.features.vent && engine.nearVent())) ? "#f1e8ca" : "#a9c0bb";
    ctx.font = "10px Trebuchet MS";
    ctx.textAlign = "center";
    var prompt = engine.nearestStation() ? "Q / E OR WHEEL · ADJUST NEARBY DIAL" : "A / D MOVE    SPACE / W JUMP    P PAUSE    R RESTART    M MUTE";
    if (engine.phaseIndex === 0 && engine.time < 12) {
      if (Math.abs(engine.player.x - 116) < 25) prompt = "TUTORIAL: PRESS A / D OR ARROWS TO WALK";
      else if (engine.nearestStation()) prompt = "TUTORIAL: PRESS Q / E TO TUNE THE RHEOSTAT";
      else prompt = "TUTORIAL: PRESS SPACE TO JUMP ACROSS THE GAP";
    }
    if (engine.features.vent && engine.nearVent()) prompt = "F BLEEDS PRESSURE    ·    Q / E ADJUST DIALS";
    ctx.fillText(prompt, 480, 504);
    ctx.textAlign = "left";
    if (engine.stationWarning()) {
      ctx.fillStyle = "#ffd08b";
      ctx.font = "bold 10px Trebuchet MS";
      ctx.fillText("⚠ STATION " + engine.features.stickyStation + " STICKING SOON", 392, 94);
    }
    if (engine.objectiveNoticeTimer > 0 && engine.objectiveNotice) {
      ctx.fillStyle = "rgba(8,22,32,.84)";
      ctx.fillRect(350, 128, 260, 26);
      ctx.strokeStyle = palette.glow;
      ctx.strokeRect(350.5, 128.5, 259, 25);
      ctx.fillStyle = "#f2e7c9";
      ctx.font = "bold 11px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.fillText(engine.objectiveNotice, 480, 145);
      ctx.textAlign = "left";
    }
    if (app.debugUnlock) {
      ctx.fillStyle = "#ffc47e";
      ctx.font = "bold 9px Trebuchet MS";
      ctx.fillText("DEBUG UNLOCK · F2", 18, 92);
    }
  };

  Renderer.prototype.drawGauge = function (engine, palette) {
    var ctx = this.ctx;
    var x = 480;
    var y = 66;
    ctx.fillStyle = "rgba(10,20,24,.88)";
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#967b4d";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 38, Math.PI * 0.78, Math.PI * 2.22);
    ctx.stroke();
    for (var i = 0; i <= 10; i++) {
      var angle = Math.PI * 0.78 + (Math.PI * 1.44) * i / 10;
      var r1 = 31;
      var r2 = i % 5 === 0 ? 25 : 28;
      ctx.strokeStyle = i >= 9 ? "#d56356" : i >= 7 ? "#d6a855" : "#a8b7a3";
      ctx.lineWidth = i % 5 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * r1, y + Math.sin(angle) * r1);
      ctx.lineTo(x + Math.cos(angle) * r2, y + Math.sin(angle) * r2);
      ctx.stroke();
    }
    var shown = engine.pressure + Math.sin(this.clock * 11) * Math.min(2.4, engine.pressure / 18);
    var angleNeedle = Math.PI * 0.78 + (Math.PI * 1.44) * Math.max(0, Math.min(100, shown)) / 100;
    if (engine.pressure > CONFIG.warningPressure) angleNeedle += Math.sin(this.clock * 37) * 0.035;
    ctx.strokeStyle = engine.pressure >= CONFIG.warningPressure ? "#fa806d" : "#f2d18a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angleNeedle) * 27, y + Math.sin(angleNeedle) * 27);
    ctx.stroke();
    ctx.fillStyle = "#dec58c";
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = engine.pressure >= CONFIG.warningPressure ? "#ff9c81" : "#d8d5b8";
    ctx.font = "bold 12px Trebuchet MS";
    ctx.textAlign = "center";
    ctx.fillText(Math.round(engine.pressure), x, y + 24);
    ctx.fillStyle = "#b7c0ab";
    ctx.font = "9px Trebuchet MS";
    ctx.fillText("PRESSURE", x, y - 45);
    ctx.textAlign = "left";
    if (engine.pressure >= CONFIG.warningPressure) {
      ctx.strokeStyle = "rgba(255,120,93," + (0.3 + Math.sin(this.clock * 13) * 0.2) + ")";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 45, 0, Math.PI * 2);
      ctx.stroke();
    }
    engine.steam.forEach(function (particle) {
      ctx.globalAlpha = Math.min(0.8, particle.life);
      ctx.fillStyle = "#d5e0d1";
      ctx.beginPath();
      ctx.arc(particle.x + Math.sin(particle.life * 11) * 7, particle.y, 3 + (1.1 - particle.life) * 7, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  };

  Renderer.prototype.drawDial = function (engine, name, x, y, palette) {
    var ctx = this.ctx;
    var value = engine.resistance[name];
    var speed = engine.currentBeltSpeed(name);
    ctx.fillStyle = "rgba(5,16,24,.82)";
    ctx.fillRect(x - 49, y - 31, 98, 76);
    ctx.strokeStyle = "rgba(177,208,195,.24)";
    ctx.strokeRect(x - 48.5, y - 30.5, 97, 75);
    ctx.fillStyle = "#d2c292";
    ctx.font = "bold 10px Trebuchet MS";
    ctx.textAlign = "center";
    ctx.fillText("STATION " + name, x, y - 17);
    ctx.strokeStyle = "#91764c";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y + 4, 19, Math.PI * 0.78, Math.PI * 2.22);
    ctx.stroke();
    ctx.strokeStyle = palette.glow;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y + 4, 19, Math.PI * 0.78, Math.PI * 0.78 + Math.PI * 1.44 * value);
    ctx.stroke();
    ctx.save();
    ctx.translate(x, y + 4);
    ctx.rotate(-2.2 + value * 2.9);
    ctx.strokeStyle = "#f7daa0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(15, 0);
    ctx.stroke();
    if (app.achievementToastTimer > 0 && app.achievementToast) {
      app.achievementToastTimer = Math.max(0, app.achievementToastTimer - 0.016);
      ctx.fillStyle = "rgba(18,38,48,.92)";
      ctx.fillRect(320, 14, 320, 30);
      ctx.strokeStyle = "#f0dfb6";
      ctx.strokeRect(320.5, 14.5, 319, 29);
      ctx.fillStyle = "#f0dfb6";
      ctx.font = "bold 11px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.fillText(app.achievementToast, 480, 33);
      ctx.textAlign = "left";
    }
    ctx.restore();
    ctx.fillStyle = "#d2e0d2";
    ctx.font = "bold 10px Trebuchet MS";
    ctx.fillText("R " + value.toFixed(2), x - 22, y + 33);
    ctx.fillStyle = "#91afad";
    ctx.font = "9px Trebuchet MS";
    ctx.fillText(Math.round(speed) + " px/s", x + 23, y + 33);
    ctx.textAlign = "left";
  };

  Renderer.prototype.drawTimeline = function (engine, palette) {
    var ctx = this.ctx;
    var x = 770;
    var y = 94;
    var width = 174;
    var horizon = 12;
    ctx.fillStyle = "rgba(5,16,24,.84)";
    ctx.fillRect(x, y, width, 96);
    ctx.fillStyle = "#c7d7c6";
    ctx.font = "bold 9px Trebuchet MS";
    ctx.fillText("JUNCTION · NEXT 12 SEC", x + 10, y + 14);
    ctx.strokeStyle = "rgba(193,215,198,.24)";
    ctx.beginPath();
    ctx.moveTo(x + 42, y + 37);
    ctx.lineTo(x + width - 9, y + 37);
    ctx.moveTo(x + 42, y + 65);
    ctx.lineTo(x + width - 9, y + 65);
    ctx.stroke();
    ctx.fillStyle = "#aad6cc";
    ctx.fillText("A", x + 13, y + 40);
    ctx.fillStyle = "#d9c594";
    ctx.fillText("B", x + 13, y + 68);
    for (var tick = 0; tick <= 12; tick += 3) {
      var tx = x + 42 + (width - 53) * tick / horizon;
      ctx.strokeStyle = "rgba(200,218,203,.18)";
      ctx.beginPath();
      ctx.moveTo(tx, y + 30);
      ctx.lineTo(tx, y + 72);
      ctx.stroke();
      ctx.fillStyle = "#829d9b";
      ctx.font = "8px Trebuchet MS";
      ctx.fillText(String(tick), tx - 3, y + 86);
    }
    var active = engine.pods.map(function (pod) {
      var end = pod.belt === "A" ? CONFIG.deliverAX : CONFIG.deliverBX;
      var distance = Math.abs(end - pod.x);
      return { belt: pod.belt, eta: distance / Math.max(25, engine.beltSpeed[pod.belt] * engine.eddyMultiplier(pod)), heavy: pod.heavy, active: true };
    });
    var future = engine.phase.schedule.slice(engine.nextSpawn).map(function (event) {
      var source = event.belt === "A" ? CONFIG.spawnAX : CONFIG.spawnBX;
      var end = event.belt === "A" ? CONFIG.deliverAX : CONFIG.deliverBX;
      var distance = Math.abs(end - source);
      var speed = engine.beltSpeed[event.belt];
      return { belt: event.belt, eta: event.at - engine.time + distance / Math.max(25, speed), heavy: event.heavy };
    });
    active.concat(future).forEach(function (pod) {
      if (pod.eta < 0 || pod.eta > horizon) return;
      var px = x + 42 + (width - 53) * pod.eta / horizon;
      var py = pod.belt === "A" ? y + 37 : y + 65;
      ctx.fillStyle = pod.belt === "A" ? "#8de1d3" : "#e4c985";
      ctx.beginPath();
      ctx.arc(px, py, pod.heavy ? 5 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      if (pod.heavy) {
        ctx.strokeStyle = "#ffb47c";
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  };

  Renderer.prototype.formatTime = function (seconds) {
    var whole = Math.ceil(seconds);
    return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
  };

  Renderer.prototype.drawTitleCard = function (app, palette) {
    var ctx = this.ctx;
    ctx.fillStyle = "rgba(3,12,20,.52)";
    ctx.fillRect(0, 0, 960, 540);
    if (app.state === "title") {
      ctx.textAlign = "center";
      ctx.fillStyle = "#d6e5d6";
      ctx.font = "12px Trebuchet MS";
      ctx.fillText("A TIDEPOOL ENGINEER'S MOONLIT SHIFT", 480, 118);
      ctx.fillStyle = "#f0dfb6";
      ctx.font = "bold 43px Georgia, serif";
      ctx.fillText("HALCYON", 480, 174);
      ctx.font = "bold 25px Georgia, serif";
      ctx.fillText("R H E O S T A T", 480, 208);
      ctx.fillStyle = "#c4d2c4";
      ctx.font = "13px Trebuchet MS";
      ctx.fillText("Keep the salvage line moving. Keep the pressure down.", 480, 246);
      var items = app.menuItems || ["Play", "Instructions", "Settings", "Credits"];
      for (var i = 0; i < items.length; i++) {
        var top = 282 + i * 44;
        var active = i === app.menuIndex;
        var hovered = i === app.menuHover;
        ctx.fillStyle = active ? "rgba(136,193,177,.24)" : "rgba(18,34,44,.72)";
        ctx.fillRect(370, top, 220, 34);
        ctx.strokeStyle = active ? palette.glow : (hovered ? "#b5d6cc" : "rgba(162,199,188,.28)");
        ctx.lineWidth = active ? 2 : 1;
        ctx.strokeRect(370, top, 220, 34);
        ctx.fillStyle = active ? "#f4e6c2" : "#c7d8d3";
        ctx.font = active ? "bold 13px Trebuchet MS" : "13px Trebuchet MS";
        ctx.fillText(items[i].toUpperCase(), 480, top + 22);
      }
      ctx.fillStyle = "#91a9a7";
      ctx.font = "11px Trebuchet MS";
      ctx.fillText("↑ / ↓ SELECT     ENTER OR CLICK TO OPEN     M SOUND", 480, 484);
      ctx.textAlign = "left";
    }
  };

  Renderer.prototype.drawSubScreen = function (app, palette) {
    var ctx = this.ctx;
    ctx.fillStyle = "rgba(4,13,22,.88)";
    ctx.fillRect(0, 0, 960, 540);
    ctx.strokeStyle = "rgba(165,204,193,.28)";
    ctx.lineWidth = 1;
    ctx.strokeRect(180, 76, 600, 424);
    ctx.textAlign = "center";
    ctx.fillStyle = "#f0dfb6";
    ctx.font = "bold 26px Georgia, serif";
    if (app.state === "instructions") {
      ctx.fillText("INSTRUCTIONS", 480, 126);
      ctx.fillStyle = "#d3e0d7";
      ctx.font = "13px Trebuchet MS";
      var lines = [
        "1. Run along the cove catwalks (A / D or Arrow Keys) and jump (Space / W).",
        "2. Stand near Rheostat Station A or B and tune resistance (Q / E or Mouse Wheel).",
        "3. Higher resistance slows that belt; lower resistance speeds it up.",
        "4. Prevent pods from colliding in the central junction.",
        "5. Press F near the central vent to release excess steam pressure.",
        "6. Deliver the target number of pods before pressure hits 100%."
      ];
      for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], 480, 184 + i * 36);
    } else if (app.state === "settings") {
      ctx.fillText("SETTINGS", 480, 126);
      ctx.fillStyle = "rgba(25,46,58,.82)";
      ctx.fillRect(360, 220, 240, 40);
      ctx.strokeStyle = palette.glow;
      ctx.strokeRect(360, 220, 240, 40);
      ctx.fillStyle = "#e8e3cb";
      ctx.font = "bold 13px Trebuchet MS";
      ctx.fillText("AUDIO: " + (app.muted ? "MUTED" : "ON") + "  (CLICK OR M)", 480, 245);
      ctx.fillStyle = "#9cb4b1";
      ctx.font = "12px Trebuchet MS";
      ctx.fillText("Press M anytime during gameplay to toggle sound.", 480, 302);
    } else if (app.state === "credits") {
      ctx.fillText("CREDITS", 480, 126);
      ctx.fillStyle = "#d3e0d7";
      ctx.font = "14px Trebuchet MS";
      ctx.fillText("HALCYON RHEOSTAT", 480, 200);
      ctx.fillStyle = "#9cb4b1";
      ctx.font = "12px Trebuchet MS";
      ctx.fillText("A Moonlit Cove Salvage Control Game", 480, 234);
      ctx.fillText("HTML5 Canvas · Procedural Web Audio · Vanilla JavaScript", 480, 272);
    }
    ctx.fillStyle = "rgba(136,193,177,.2)";
    ctx.fillRect(390, 448, 180, 40);
    ctx.strokeStyle = palette.glow;
    ctx.strokeRect(390, 448, 180, 40);
    ctx.fillStyle = "#f0dfb6";
    ctx.font = "bold 12px Trebuchet MS";
    ctx.fillText("BACK TO MENU (ESC)", 480, 473);
    ctx.textAlign = "left";
  };

  Renderer.prototype.drawSelection = function (app, palette) {
    var ctx = this.ctx;
    ctx.fillStyle = "rgba(4,13,22,.86)";
    ctx.fillRect(0, 0, 960, 540);
    ctx.textAlign = "center";
    if (app.state === "levels") {
      ctx.fillStyle = "#e6dec1";
      ctx.font = "bold 28px Georgia, serif";
      ctx.fillText("Choose a coastline", 480, 91);
      ctx.fillStyle = "#9fb6b1";
      ctx.font = "12px Trebuchet MS";
      ctx.fillText("← / → SELECT     ENTER TO OPEN", 480, 118);
      LEVELS.forEach(function (level, index) {
        var x = 122 + index * 179;
        var locked = index * 6 > app.unlocked && !app.debugUnlock;
        var selected = index === app.selectedLevel;
        ctx.fillStyle = selected ? "rgba(136,193,177,.18)" : "rgba(29,48,57,.58)";
        ctx.fillRect(x - 74, 177, 148, 175);
        ctx.strokeStyle = selected ? level.tint : "rgba(176,207,191,.19)";
        ctx.lineWidth = selected ? 2 : 1;
        ctx.strokeRect(x - 74, 177, 148, 175);
        ctx.fillStyle = locked ? "#53676b" : level.tint;
        ctx.font = "bold 17px Georgia, serif";
        ctx.fillText(String(index + 1).padStart(2, "0"), x, 220);
        ctx.fillStyle = locked ? "#637579" : "#e2e4d0";
        ctx.font = "bold 11px Trebuchet MS";
        ctx.fillText(level.name, x, 249);
        ctx.fillStyle = "#97aaa8";
        ctx.font = "9px Trebuchet MS";
        ctx.fillText(level.subtitle, x, 276);
        ctx.fillText(locked ? "SEALED" : "6 PHASES", x, 321);
      });
      ctx.fillStyle = "#a7bdba";
      ctx.font = "12px Trebuchet MS";
      ctx.fillText("F2  DEBUG UNLOCK     ·     ESC  TITLE", 480, 408);
      if (engine.objectiveNoticeTimer > 0 && engine.objectiveNotice) {
      ctx.fillStyle = "rgba(8,22,32,.84)";
      ctx.fillRect(350, 128, 260, 26);
      ctx.strokeStyle = palette.glow;
      ctx.strokeRect(350.5, 128.5, 259, 25);
      ctx.fillStyle = "#f2e7c9";
      ctx.font = "bold 11px Trebuchet MS";
      ctx.textAlign = "center";
      ctx.fillText(engine.objectiveNotice, 480, 145);
      ctx.textAlign = "left";
    }
    if (app.debugUnlock) {
        ctx.fillStyle = "#ffca87";
        ctx.fillText("DEBUG: ALL PHASES UNLOCKED", 480, 438);
      }
    } else {
      ctx.fillStyle = "#e6dec1";
      ctx.font = "bold 28px Georgia, serif";
      ctx.fillText(LEVELS[app.selectedLevel].name, 480, 73);
      ctx.fillStyle = "#9fb6b1";
      ctx.font = "12px Trebuchet MS";
      ctx.fillText("← / → OR ↑ / ↓ SELECT     ENTER TO PLAY     ESC BACK", 480, 100);
      for (var i = 0; i < 6; i++) {
        var index = app.selectedLevel * 6 + i;
        var phase = PHASES[index];
        var col = i % 3;
        var row = Math.floor(i / 3);
        var x = 251 + col * 229;
        var y = 167 + row * 143;
        var unlocked = index <= app.unlocked || app.debugUnlock;
        var selected = index === app.selectedPhase;
        ctx.fillStyle = selected ? "rgba(125,190,177,.17)" : "rgba(27,44,55,.62)";
        ctx.fillRect(x - 98, y - 37, 196, 105);
        ctx.strokeStyle = selected ? LEVELS[phase.level].tint : "rgba(176,207,191,.2)";
        ctx.lineWidth = selected ? 2 : 1;
        ctx.strokeRect(x - 98, y - 37, 196, 105);
        ctx.textAlign = "left";
        ctx.fillStyle = unlocked ? LEVELS[phase.level].tint : "#607579";
        ctx.font = "bold 16px Trebuchet MS";
        ctx.fillText(phase.id, x - 82, y - 10);
        ctx.fillStyle = unlocked ? "#e5e3d0" : "#748487";
        ctx.font = "bold 12px Trebuchet MS";
        ctx.fillText(unlocked ? phase.title : "LOCKED", x - 39, y - 10);
        ctx.fillStyle = "#94aaa7";
        ctx.font = "9px Trebuchet MS";
        ctx.fillText(unlocked ? phase.hint : "Complete the previous phase to unlock.", x - 82, y + 15, 162);
        var record = app.best[phase.id];
        ctx.fillStyle = "#d5bd80";
        ctx.fillText(record ? "★".repeat(record.stars) + "  BEST " + this.formatTime(record.time) : "TARGET  " + phase.quota + " PODS", x - 82, y + 48);
        ctx.textAlign = "center";
      }
      ctx.fillStyle = "#a7bdba";
      ctx.font = "11px Trebuchet MS";
      ctx.fillText("F2  DEBUG UNLOCK     ·     " + (app.debugUnlock ? "ALL PHASES OPEN" : "PHASES UNLOCK IN ORDER"), 480, 487);
    }
    ctx.textAlign = "left";
  };

  Renderer.prototype.drawOverlay = function (app, palette) {
    var ctx = this.ctx;
    ctx.fillStyle = "rgba(3,10,17,.76)";
    ctx.fillRect(0, 0, 960, 540);
    ctx.textAlign = "center";
    if (app.state === "intro") {
      var phase = PHASES[app.selectedPhase];
      ctx.fillStyle = LEVELS[phase.level].tint;
      ctx.font = "bold 13px Trebuchet MS";
      ctx.fillText("PHASE " + phase.id + "  ·  " + LEVELS[phase.level].name.toUpperCase(), 480, 196);
      ctx.fillStyle = "#f0e2c1";
      ctx.font = "bold 32px Georgia, serif";
      ctx.fillText(phase.title, 480, 243);
      ctx.fillStyle = "#bdcebf";
      ctx.font = "15px Trebuchet MS";
      ctx.fillText(phase.hint, 480, 282);
      ctx.fillStyle = palette.glow;
      ctx.font = "bold 13px Trebuchet MS";
      ctx.fillText("ENTER OR CLICK TO START", 480, 347);
    } else if (app.state === "pause") {
      this.panelTitle("SHIFT PAUSED", "P OR ESC TO RESUME   ·   R TO RESTART", palette);
    } else if (app.state === "win") {
      this.panelTitle("QUOTA MET", app.engine.delivered + " / " + app.engine.phase.quota + " FLOAT PODS DELIVERED", palette);
      this.drawStars(app.lastStarCount);
      ctx.fillStyle = "#a8beb8";
      ctx.font = "12px Trebuchet MS";
      ctx.fillText("SCORE " + app.engine.score + "   ·   TIME " + this.formatTime(app.engine.time) + "   ·   PEAK " + Math.round(app.engine.peakPressure) + "%", 480, 329);
      ctx.fillStyle = palette.glow;
      ctx.font = "bold 13px Trebuchet MS";
      ctx.fillText("ENTER OR CLICK FOR NEXT PHASE", 480, 378);
      ctx.fillStyle = "#9bb0ac";
      ctx.font = "11px Trebuchet MS";
      ctx.fillText("R TO RUN THIS PHASE AGAIN", 480, 407);
    } else if (app.state === "lose") {
      this.panelTitle("SHIFT LOST", "EXACT FAILURE: " + app.engine.reason, palette);
      ctx.fillStyle = "#f1c187";
      ctx.font = "bold 13px Trebuchet MS";
      ctx.fillText("ENTER OR CLICK TO RETRY     ·     R TO RESTART", 480, 367);
    } else if (app.state === "complete") {
      this.panelTitle("THE COVE IS SAVED", "ALL 30 PHASES COMPLETE  ·  THE SALVAGE LINE SINGS", palette);
      this.drawStars(app.lastStarCount);
      ctx.fillStyle = palette.glow;
      ctx.font = "bold 13px Trebuchet MS";
      ctx.fillText("ENTER OR CLICK TO RETURN TO THE COASTLINES", 480, 380);
    }
    ctx.textAlign = "left";
  };

  Renderer.prototype.panelTitle = function (title, subtitle, palette) {
    var ctx = this.ctx;
    ctx.fillStyle = "#eaddbf";
    ctx.font = "bold 33px Georgia, serif";
    ctx.fillText(title, 480, 239);
    ctx.fillStyle = palette.glow;
    ctx.font = "13px Trebuchet MS";
    ctx.fillText(subtitle, 480, 285);
  };

  Renderer.prototype.drawStars = function (count) {
    var ctx = this.ctx;
    ctx.fillStyle = "#efcc7f";
    ctx.font = "29px Georgia, serif";
    ctx.fillText("★".repeat(count) + "☆".repeat(3 - count), 480, 318);
  };

  root.GameRenderer = Renderer;
}(typeof window !== "undefined" ? window : globalThis));
