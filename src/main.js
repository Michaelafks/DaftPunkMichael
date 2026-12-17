class HelloScene extends Phaser.Scene {
  constructor() {
    super('hello');
    this.introComplete = false;
    this.logoRevealStarted = false;
    this.buttonVisible = false;
    this.buttonPulseScale = 1;
  }

  preload() {
    this.load.image('background', './src/Background.png');
    this.load.image('integrantes', './src/Integrantes.png');
    this.load.image('logo', './src/Logotipo.png');
    this.load.audio('intro-audio', './src/IntroAudio.mp3');
  }

  create() {
    this.background = this.add.image(0, 0, 'background').setOrigin(0);
    this.createStageLightTexture();
    this.stageLightCyan = this.add.image(0, 0, 'stage-light')
      .setTint(0x32d9ff)
      .setBlendMode(Phaser.BlendModes.SCREEN)
      .setAlpha(0.3);
    this.stageLightAmber = this.add.image(0, 0, 'stage-light')
      .setTint(0xffa43a)
      .setBlendMode(Phaser.BlendModes.SCREEN)
      .setAlpha(0.3);
    this.perspectiveFloor = this.add.graphics()
      .setBlendMode(Phaser.BlendModes.SCREEN);
    this.integrantes = this.add.image(
      0,
      0,
      'integrantes',
    );
    this.glitchCyan = this.add.image(0, 0, 'integrantes')
      .setTint(0x20ddff)
      .setBlendMode(Phaser.BlendModes.SCREEN)
      .setAlpha(0);
    this.glitchMagenta = this.add.image(0, 0, 'integrantes')
      .setTint(0xff3d9a)
      .setBlendMode(Phaser.BlendModes.SCREEN)
      .setAlpha(0);
    this.logo = this.add.image(0, 0, 'logo');
    this.enterButton = this.add.container(0, 0);
      this.buttonGlow = this.add.graphics();
    this.buttonBackground = this.add.graphics();
    this.enterLabel = this.add.text(0, 0, 'INGRESAR', {
      color: '#080808',
      fontFamily: 'Arial, sans-serif',
      fontSize: '58px',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.enterButton.add([this.buttonGlow, this.buttonBackground, this.enterLabel]);
    this.enterButton.setSize(460, 104);
    this.enterButton.setInteractive({ useHandCursor: true });
    this.enterButton.on('pointerdown', () => {
      if (!this.introComplete) {
        return;
      }

      this.enterButton.disableInteractive();
      if (this.fallbackPulse) {
        this.fallbackPulse.stop();
        this.fallbackPulse = null;
      }
      this.introAudio.stop();
      this.cameras.main.fadeOut(350, 0, 0, 0);
      this.time.delayedCall(350, () => this.scene.start('menu'));
    });
    this.audioToggle = document.querySelector('#audio-toggle');
    this.audioToggle.addEventListener('click', () => {
      const muted = !this.sound.mute;
      this.sound.setMute(muted);
      this.audioToggle.classList.toggle('is-muted', muted);
      this.audioToggle.setAttribute('aria-pressed', String(muted));
      this.audioToggle.setAttribute('aria-label', muted ? 'Activar audio' : 'Silenciar audio');
      this.audioToggle.title = muted ? 'Activar audio' : 'Silenciar audio';
      if (muted && this.fallbackPulse) {
        this.fallbackPulse.stop();
        this.fallbackPulse = null;
        this.enterButton.setScale(1);
      } else {
        this.startFallbackPulse();
      }
    });
    this.introAudio = this.sound.add('intro-audio');
    this.createMusicAnalyser();

    if (this.sound.locked) {
      this.sound.once(Phaser.Sound.Events.UNLOCKED, this.playIntroAudio, this);
    } else {
      this.playIntroAudio();
    }

    this.layout(this.scale.gameSize);
    this.startIntroAnimation();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this);
    });
  }

  createMusicAnalyser() {
    const context = this.sound.context;
    if (!context || !this.introAudio.volumeNode) {
      return;
    }

    this.musicAnalyser = context.createAnalyser();
    this.musicAnalyser.fftSize = 2048;
    this.musicAnalyser.smoothingTimeConstant = 0.65;
    this.frequencyData = new Uint8Array(this.musicAnalyser.frequencyBinCount);
    this.bassBinCount = Math.min(
      this.frequencyData.length,
      Math.ceil(180 / (context.sampleRate / this.musicAnalyser.fftSize)),
    );

    const silentGain = context.createGain();
    silentGain.gain.value = 0;
    this.introAudio.volumeNode.connect(this.musicAnalyser);
    this.musicAnalyser.connect(silentGain);
    silentGain.connect(context.destination);
  }

  playIntroAudio() {
    this.introAudio.setVolume(1);
    this.introAudio.play();
    this.startFallbackPulse();
    this.tweens.add({
      targets: this.introAudio,
      volume: 0,
      delay: 28000,
      duration: 2000,
      onComplete: () => {
        this.introAudio.stop();
        if (this.fallbackPulse) {
          this.fallbackPulse.stop();
          this.fallbackPulse = null;
          this.enterButton.setScale(1);
        }
      },
    });
  }

  createStageLightTexture() {
    const texture = this.textures.createCanvas('stage-light', 512, 512);
    const context = texture.getContext();
    const gradient = context.createRadialGradient(256, 256, 8, 256, 256, 256);

    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
    gradient.addColorStop(0.35, 'rgba(255, 255, 255, 0.18)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 512, 512);
    texture.refresh();
  }

  startIntroAnimation() {
    this.logo.setAlpha(0).setScale(this.logoScale * 0.7);
    this.enterButton.setAlpha(0).setScale(0.9);
    this.logoRevealStarted = false;
    this.buttonVisible = false;
    this.integrantes.setAlpha(1);
    this.glitchCyan.setAlpha(0);
    this.glitchMagenta.setAlpha(0);
    this.integrantes.setY(-this.integrantes.displayHeight / 2);

    this.tweens.add({
      targets: this.integrantes,
      y: this.scale.gameSize.height / 2,
      duration: 1600,
      ease: 'Cubic.easeOut',
      onComplete: () => this.playHelmetGlitch(),
    });
  }

  playHelmetGlitch() {
    if (this.glitchEvent) {
      return;
    }

    let frame = 0;
    this.glitchEvent = this.time.addEvent({
      delay: 45,
      repeat: 11,
      callback: () => {
        const gameSize = this.scale.gameSize;
        const centerX = gameSize.width / 2;
        const centerY = gameSize.height / 2;
        const offsetX = Phaser.Math.Between(-10, 10);
        const offsetY = Phaser.Math.Between(-4, 4);
        const visible = frame % 3 !== 2;

        this.integrantes.setPosition(centerX + offsetX, centerY + offsetY);
        this.integrantes.setAlpha(visible ? 0.82 : 1);
        this.glitchCyan
          .setPosition(centerX - 8 - offsetX, centerY + offsetY)
          .setAlpha(visible ? 0.42 : 0);
        this.glitchMagenta
          .setPosition(centerX + 8 + offsetX, centerY - offsetY)
          .setAlpha(visible ? 0.35 : 0);
        frame += 1;
        if (frame === 12) {
          this.integrantes.setPosition(centerX, centerY).setAlpha(1);
          this.glitchCyan.setPosition(centerX, centerY).setAlpha(0);
          this.glitchMagenta.setPosition(centerX, centerY).setAlpha(0);
          this.glitchEvent = null;
          if (!this.logoRevealStarted) {
            this.logoRevealStarted = true;
            this.revealLogo();
          }
          if (!this.glitchLoop) {
            this.glitchLoop = this.time.addEvent({
              delay: 1600,
              loop: true,
              callback: () => this.playHelmetGlitch(),
            });
          }
        }
      },
    });
  }

  revealLogo() {
    this.tweens.add({
      targets: this.logo,
      alpha: 1,
      scaleX: this.logoScale,
      scaleY: this.logoScale,
      duration: 800,
      ease: 'Back.easeOut',
      onComplete: () => this.revealEnterButton(),
    });
  }

  revealEnterButton() {
    this.tweens.add({
      targets: this.enterButton,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      duration: 500,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.introComplete = true;
        this.buttonVisible = true;
        this.startFallbackPulse();
      },
    });
  }

  startFallbackPulse() {
    if (this.musicAnalyser || !this.buttonVisible || !this.introAudio.isPlaying || this.fallbackPulse) {
      return;
    }

    this.fallbackPulse = this.tweens.add({
      targets: this.enterButton,
      scaleX: 1.06,
      scaleY: 1.06,
      duration: 250,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    });
  }

  update() {
    this.drawPerspectiveFloor();
    this.updateStageLights();
    this.updateHelmetGlitch();

    if (!this.musicAnalyser || !this.buttonVisible) {
      return;
    }

    if (!this.introAudio.isPlaying || this.sound.mute) {
      this.buttonPulseScale = 1;
      this.enterButton.setScale(1);
      return;
    }

    this.musicAnalyser.getByteFrequencyData(this.frequencyData);
    let bass = 0;
    for (let index = 1; index < this.bassBinCount; index += 1) {
      bass += this.frequencyData[index];
    }

    const averageBass = bass / Math.max(1, this.bassBinCount - 1);
    const pulse = Phaser.Math.Clamp(averageBass / 160, 0, 1);
    const targetScale = 1 + pulse * 0.12;
    this.buttonPulseScale = Phaser.Math.Linear(this.buttonPulseScale, targetScale, 0.3);
    this.enterButton.setScale(this.buttonPulseScale);
  }

  drawPerspectiveFloor() {
    const gameSize = this.scale.gameSize;
    const horizonY = gameSize.height * 0.72;
    const floorBottom = gameSize.height * 1.08;
    const centerX = gameSize.width / 2;
    const rowCount = 14;
    const columnCount = 18;
    const scroll = (this.time.now * 0.0003) % 1;
    const lineScale = Math.min(gameSize.width / 1152, gameSize.height / 648);

    this.perspectiveFloor.clear();

    for (let row = 0; row < rowCount; row += 1) {
      const depth = (row + scroll) / rowCount;
      const y = horizonY + (floorBottom - horizonY) * depth * depth;
      const color = row % 3 === 0 ? 0xff4bba : 0x32d9ff;
      const alpha = 0.12 + depth * 0.34;

      this.perspectiveFloor.lineStyle(4 * lineScale, color, alpha * 0.16);
      this.perspectiveFloor.lineBetween(0, y, gameSize.width, y);
      this.perspectiveFloor.lineStyle(1.2 * lineScale, color, alpha);
      this.perspectiveFloor.lineBetween(0, y, gameSize.width, y);
    }

    for (let column = 0; column <= columnCount; column += 1) {
      const bottomX = (gameSize.width * column) / columnCount;
      const color = column % 2 === 0 ? 0x32d9ff : 0xff4bba;

      this.perspectiveFloor.lineStyle(4 * lineScale, color, 0.045);
      this.perspectiveFloor.lineBetween(centerX, horizonY, bottomX, floorBottom);
      this.perspectiveFloor.lineStyle(1.2 * lineScale, color, 0.24);
      this.perspectiveFloor.lineBetween(centerX, horizonY, bottomX, floorBottom);
    }
  }

  updateHelmetGlitch() {
    if (!this.logoRevealStarted || this.glitchEvent) {
      return;
    }

    const gameSize = this.scale.gameSize;
    const centerX = gameSize.width / 2;
    const centerY = gameSize.height / 2;
    const offset = Math.sin(this.time.now * 0.02) * 2;

    this.glitchCyan
      .setPosition(centerX - 3 + offset, centerY)
      .setAlpha(0.12);
    this.glitchMagenta
      .setPosition(centerX + 3 - offset, centerY)
      .setAlpha(0.12);
  }

  updateStageLights() {
    const gameSize = this.scale.gameSize;
    const sweep = (Math.sin(this.time.now * 0.00045) + 1) / 2;
    const brightness = 0.22 + ((Math.sin(this.time.now * 0.0016) + 1) / 2) * 0.1;

    this.stageLightCyan
      .setPosition(gameSize.width * (0.2 + sweep * 0.24), gameSize.height * 0.4)
      .setAlpha(brightness);
    this.stageLightAmber
      .setPosition(gameSize.width * (0.8 - sweep * 0.24), gameSize.height * 0.4)
      .setAlpha(brightness);
  }

  onResize(gameSize) {
    if (!this.introComplete) {
      this.tweens.killTweensOf(this.integrantes);
      this.tweens.killTweensOf(this.logo);
      this.tweens.killTweensOf(this.enterButton);
      if (this.glitchEvent) {
        this.glitchEvent.remove();
        this.glitchEvent = null;
      }
      if (this.glitchLoop) {
        this.glitchLoop.remove();
        this.glitchLoop = null;
      }
    }
    this.layout(gameSize);
    if (!this.introComplete) {
      this.startIntroAnimation();
    }
  }

  layout(gameSize) {
    const centerX = gameSize.width / 2;
    const designScale = Math.min(gameSize.width / 1152, gameSize.height / 648);
    const integrantesScale = Math.min(
      gameSize.width / this.integrantes.width,
      gameSize.height / this.integrantes.height,
    );
    this.logoScale = designScale * 0.36;
    const buttonScale = 0.7;
    const buttonWidth = Math.min(gameSize.width * 0.88, 460 * designScale) * buttonScale;
    const buttonHeight = Math.min(gameSize.height * 0.24, 104 * designScale) * buttonScale;
    const buttonCenterY = gameSize.height * 0.865;

    this.background.setDisplaySize(gameSize.width, gameSize.height);
    this.stageLightCyan.setDisplaySize(gameSize.width * 1.35, gameSize.height * 1.35);
    this.stageLightAmber.setDisplaySize(gameSize.width * 1.35, gameSize.height * 1.35);
    this.integrantes
      .setPosition(centerX, gameSize.height / 2)
      .setScale(integrantesScale);
    this.glitchCyan
      .setPosition(centerX, gameSize.height / 2)
      .setScale(integrantesScale)
      .setAlpha(0);
    this.glitchMagenta
      .setPosition(centerX, gameSize.height / 2)
      .setScale(integrantesScale)
      .setAlpha(0);
    this.logo
      .setPosition(centerX, gameSize.height * 0.48)
      .setScale(this.logoScale);

    this.enterButton
      .setPosition(centerX, buttonCenterY)
      .setScale(1);
    this.buttonGlow
      .clear()
      .fillStyle(0x32d9ff, 0.08)
      .fillRoundedRect(
        -buttonWidth / 2 - 22 * designScale * buttonScale,
        -buttonHeight / 2 - 22 * designScale * buttonScale,
        buttonWidth + 44 * designScale * buttonScale,
        buttonHeight + 44 * designScale * buttonScale,
        34 * designScale * buttonScale,
      )
      .fillStyle(0x32d9ff, 0.14)
      .fillRoundedRect(
        -buttonWidth / 2 - 11 * designScale * buttonScale,
        -buttonHeight / 2 - 11 * designScale * buttonScale,
        buttonWidth + 22 * designScale * buttonScale,
        buttonHeight + 22 * designScale * buttonScale,
        28 * designScale * buttonScale,
      )
      .fillStyle(0x32d9ff, 0.2)
      .fillRoundedRect(
        -buttonWidth / 2 - 4 * designScale * buttonScale,
        -buttonHeight / 2 - 4 * designScale * buttonScale,
        buttonWidth + 8 * designScale * buttonScale,
        buttonHeight + 8 * designScale * buttonScale,
        24 * designScale * buttonScale,
      );
    this.buttonBackground
      .clear()
      .fillStyle(0xfffcf4)
      .fillRoundedRect(
        -buttonWidth / 2,
        -buttonHeight / 2,
        buttonWidth,
        buttonHeight,
        22 * designScale,
      );
    this.enterLabel
      .setPosition(0, 0)
      .setFontSize(`${58 * designScale * buttonScale}px`);
  }
}

class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create() {
    this.background = this.add.image(0, 0, 'background').setOrigin(0);
    this.createVinylTexture();
    this.vinyl = this.add.image(0, 0, 'vinyl');
    this.helmets = this.add.image(0, 0, 'integrantes');
    this.logo = this.add.image(0, 0, 'logo');
    this.waveform = this.add.graphics();
    this.createMenuButtons();
    this.eventDate = this.add.text(0, 0, 'EN QUITO\n22 DE ENERO 2027', {
      align: 'center',
      color: '#ffffff',
      fontFamily: 'Arial, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
      lineSpacing: 4,
      stroke: '#10151f',
      strokeThickness: 5,
    }).setOrigin(0.5);

    this.layout(this.scale.gameSize);
    this.startMenuAnimations();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this);
    });
    this.cameras.main.fadeIn(350, 0, 0, 0);
  }

  createVinylTexture() {
    const size = 800;
    const texture = this.textures.createCanvas('vinyl', size, size);
    const context = texture.getContext();
    const center = size / 2;
    const record = context.createRadialGradient(center, center, 18, center, center, center);

    context.beginPath();
    context.arc(center, center, center, 0, Math.PI * 2);
    context.clip();
    record.addColorStop(0, '#d6a64c');
    record.addColorStop(0.18, '#302515');
    record.addColorStop(0.2, '#14191d');
    record.addColorStop(0.55, '#05090c');
    record.addColorStop(0.78, '#111920');
    record.addColorStop(1, '#020406');
    context.fillStyle = record;
    context.fillRect(0, 0, size, size);

    for (let radius = 175; radius < center; radius += 7) {
      context.beginPath();
      context.arc(center, center, radius, 0, Math.PI * 2);
      context.strokeStyle = radius % 14 === 0
        ? 'rgba(255, 255, 255, 0.09)'
        : 'rgba(0, 0, 0, 0.55)';
      context.lineWidth = 2;
      context.stroke();
    }

    const label = context.createRadialGradient(center, center, 8, center, center, 145);
    label.addColorStop(0, '#f3d37d');
    label.addColorStop(0.3, '#9b7132');
    label.addColorStop(1, '#352817');
    context.beginPath();
    context.arc(center, center, 145, 0, Math.PI * 2);
    context.fillStyle = label;
    context.fill();
    context.strokeStyle = 'rgba(255, 224, 144, 0.9)';
    context.lineWidth = 4;
    context.stroke();
    for (let index = 0; index < 36; index += 1) {
      const angle = (Math.PI * 2 * index) / 36;
      const innerRadius = 112;
      const outerRadius = index % 3 === 0 ? 134 : 126;
      context.beginPath();
      context.moveTo(
        center + Math.cos(angle) * innerRadius,
        center + Math.sin(angle) * innerRadius,
      );
      context.lineTo(
        center + Math.cos(angle) * outerRadius,
        center + Math.sin(angle) * outerRadius,
      );
      context.strokeStyle = 'rgba(255, 229, 164, 0.65)';
      context.lineWidth = index % 3 === 0 ? 3 : 1.5;
      context.stroke();
    }
    context.beginPath();
    context.arc(center, center, 12, 0, Math.PI * 2);
    context.fillStyle = '#d6dbe0';
    context.fill();
    context.beginPath();
    context.arc(center + 78, center - 70, 5, 0, Math.PI * 2);
    context.fillStyle = '#ffe3a0';
    context.fill();
    texture.refresh();
  }

  startMenuAnimations() {
    this.tweens.add({
      targets: this.vinyl,
      angle: 360,
      duration: 6000,
      ease: 'Linear',
      repeat: -1,
    });

    [this.discographyButton, this.ticketsButton].forEach((button, index) => {
      this.tweens.add({
        targets: button.container,
        scaleX: 1.045,
        scaleY: 1.045,
        duration: 850,
        delay: index * 425,
        ease: 'Sine.easeInOut',
        yoyo: true,
        repeat: -1,
      });
    });
  }

  createMenuButtons() {
    const makeButton = (label, accent) => {
      const container = this.add.container(0, 0);
      const glow = this.add.graphics();
      const background = this.add.graphics();
      const text = this.add.text(0, 0, label, {
        align: 'center',
        color: accent === 0x32d9ff ? '#eafcff' : '#ffd35c',
        fontFamily: 'Arial, sans-serif',
        fontSize: '24px',
        fontStyle: 'bold',
      }).setOrigin(0.5);
      container.add([glow, background, text]);
      return { container, glow, background, text, accent };
    };

    this.discographyButton = makeButton('DISCOGRAFÍA', 0x32d9ff);
    this.ticketsButton = makeButton('TICKETS', 0xffb52e);
  }

  layout(gameSize) {
    const { width, height } = gameSize;
    const designScale = Math.min(width / 846, height / 536);
    const compactLayout = width < 600;
    const vinylSize = Math.min(height * 1.02, width * 0.68);
    const logoWidth = Math.min(width * 0.52, height * 0.85);
    const buttonWidth = Math.min(width * 0.24, 200 * designScale);
    const buttonHeight = Math.min(height * 0.14, 74 * designScale);
    const helmetWidth = width * (compactLayout ? 1.05 : 1.3);

    this.background.setPosition(0, 0).setDisplaySize(width, height);
    this.vinyl.setPosition(width / 2, height * 0.53).setDisplaySize(vinylSize, vinylSize);
    this.helmets
      .setPosition(width / 2, height * (compactLayout ? 0.48 : 0.57))
      .setDisplaySize(helmetWidth, helmetWidth / 1.5);
    this.logo
      .setPosition(width / 2, height * 0.29)
      .setDisplaySize(logoWidth, logoWidth / 1.5);

    this.waveform.clear();
    const centerY = height * 0.56;
    const waveWidth = width * 0.58;
    for (let index = 0; index < 72; index += 1) {
      const x = width / 2 - waveWidth / 2 + (waveWidth * index) / 71;
      const envelope = Math.sin((index / 71) * Math.PI);
      const barHeight = (8 + Math.abs(Math.sin(index * 2.17)) * 36) * envelope * designScale;
      const color = x < width / 2 ? 0x32d9ff : 0xffa43a;
      this.waveform.lineStyle(2 * designScale, color, 0.82);
      this.waveform.lineBetween(x, centerY - barHeight / 2, x, centerY + barHeight / 2);
    }

    this.layoutButton(this.discographyButton, width * 0.35, height * 0.63, buttonWidth, buttonHeight, designScale);
    this.layoutButton(this.ticketsButton, width * 0.65, height * 0.63, buttonWidth, buttonHeight, designScale);
    this.eventDate
      .setPosition(width / 2, height * 0.9)
      .setFontSize(`${Math.max(18, 30 * designScale)}px`);
  }

  layoutButton(button, x, y, width, height, scale) {
    const radius = 22 * scale;
    button.container.setPosition(x, y);
    button.glow
      .clear()
      .fillStyle(button.accent, 0.12)
      .fillRoundedRect(-width / 2 - 12 * scale, -height / 2 - 12 * scale, width + 24 * scale, height + 24 * scale, radius + 10 * scale)
      .fillStyle(button.accent, 0.22)
      .fillRoundedRect(-width / 2 - 5 * scale, -height / 2 - 5 * scale, width + 10 * scale, height + 10 * scale, radius + 5 * scale);
    button.background
      .clear()
      .fillStyle(0x070b0e, 0.88)
      .fillRoundedRect(-width / 2, -height / 2, width, height, radius)
      .lineStyle(2 * scale, button.accent, 0.95)
      .strokeRoundedRect(-width / 2, -height / 2, width, height, radius);
    button.text.setFontSize(`${Math.max(14, 24 * scale)}px`);
  }

  onResize(gameSize) {
    this.layout(gameSize);
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: '#18202c',
  scale: {
    mode: Phaser.Scale.RESIZE,
  },
  scene: [HelloScene, MenuScene],
});
