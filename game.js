/* ==========================================================================
   Ultimate F1 Racing — Main Game Controller
   Coordinates the game loop, state machine, canvas renderer, input, and HUD.
   ========================================================================== */

(function (global) {
    'use strict';

    const UltimateF1 = (global.UltimateF1 = global.UltimateF1 || {});

    class GameController {
        constructor() {
            this.config = UltimateF1.Config;
            this.GameState = UltimateF1.GameState;

            this.canvas = document.getElementById('game-canvas');
            if (!this.canvas) {
                throw new Error('Ultimate F1 Racing: Missing #game-canvas element.');
            }

            this.renderer = new UltimateF1.Renderer(this.canvas, this.config);
            this.webglContainer = document.getElementById('webgl-container');
            this.world3d = null;
            if (UltimateF1.World3D && typeof THREE !== 'undefined' && this.webglContainer) {
                try {
                    this.world3d = new UltimateF1.World3D(this.webglContainer, this.config);
                } catch (_err) {
                    this.world3d = null;
                }
            }
            this.input = new UltimateF1.InputManager(this.config.KEY_BINDINGS);
            this.hud = new UltimateF1.HUDController(this.config);
            this.menu = new UltimateF1.MenuController(this.config, UltimateF1.Data);
            this.garage = new UltimateF1.GarageController(this.config, UltimateF1.Data);
            this.championship = new UltimateF1.ChampionshipController(this.config, UltimateF1.Data);
            this.physics = new UltimateF1.CarPhysics(this.config);
            this.audio = UltimateF1.AudioEngine ? new UltimateF1.AudioEngine() : null;
            this.modes = UltimateF1.RaceModesController
                ? new UltimateF1.RaceModesController(UltimateF1.Data)
                : null;
            this.career = UltimateF1.CareerController
                ? new UltimateF1.CareerController()
                : null;
            this.ai = new UltimateF1.AIManager();
            this.activeSessionType = 'RACE';

            // Initial preview scene (track, player car, grid opponents, lap counter)
            this.scene = UltimateF1.createInitialPreviewScene(this.config);

            this.state = this.GameState.MENU;
            this.navigationHistory = [];
            this.elapsedTime = 0;
            this.lastDt = 0.016;
            this.sessionTimeMs = 0;
            this.cameraModes = ['CHASE', 'COCKPIT', 'TV POD'];
            this.cameraIndex = 0;
            this.lastTimestamp = 0;
            this.rafId = null;

            // Optional FPS telemetry (toggle with F3)
            this.showFps = false;
            this.fpsFrames = 0;
            this.fpsAccum = 0;
            this.currentFps = 60;

            this.loop = this.loop.bind(this);
            this.handleResize = this.handleResize.bind(this);
        }

        init() {
            this.input.attach();
            this.bindInputActions();
            this.hud.bindCallbacks({
                onNavigate: (targetState) => this.navigateTo(targetState),
                onBack: () => this.navigateBack(),
                onLaunchGrid: () => this.enterReadyGrid(),
                onReturnMenu: () => this.returnToMenu(),
                onTogglePause: () => this.togglePause(),
                onToggleDrs: () => this.handleToggleDrs(),
                onToggleTrans: () => this.handleToggleTransmission(),
                onChangeCamera: () => this.cycleCamera(),
                onResetCar: () => this.resetCarToTrack(),
                onSelectCompound: (compoundId) => this.selectTireCompound(compoundId),
                onShiftUp: () => this.handleShiftUp(),
                onShiftDown: () => this.handleShiftDown(),
                onTouchAction: (action, down) => this.input.setTouchAction(action, down),
                onNextSession: () => this.advanceWeekendSession(),
                onStartFromGrid: () => this.startMainRaceFromGrid(),
            });

            this.championship.init({
                onTeamChange: (team) => {
                    this.garage.selectCar(team.id, true);
                    if (this.garage.isUnlocked(team.id)) {
                        this.garage.handlePrimaryAction();
                    }
                    this.menu.renderRaceTeamStrip();
                    this.menu.updateRaceSummary();
                },
                onOpenGarage: (teamId) => {
                    this.garage.selectCar(teamId, true);
                    this.navigateTo(this.GameState.GARAGE);
                },
                onRoundSimulated: () => {
                    const nextCircuit = this.championship.getSelectedCircuit();
                    this.menu.selection.trackId = nextCircuit.id;
                    this.menu.renderTrackGrid();
                    this.menu.updateRaceSummary();
                },
                onToast: (message) => this.menu.showToast(message),
            });

            this.garage.init({
                onEquippedChange: (equippedCar) => {
                    this.menu.selection.carId = equippedCar.id;
                    this.menu.selection.teamId = equippedCar.id;
                    this.championship.selectTeam(equippedCar.id, false);
                    this.menu.renderRaceTeamStrip();
                    this.menu.updateRaceSummary();
                    this.applySelectionToScene(
                        this.menu.getSelectedTrack(),
                        equippedCar,
                        this.menu.selection
                    );
                },
                onUpgradePurchased: (carName, catName, newLvl, cost) => {
                    if (this.career) {
                        this.career.logUpgrade(carName, catName, newLvl, cost);
                    }
                },
                onToast: (message) => this.menu.showToast(message),
            });

            this.menu.attachGarage(this.garage);
            this.menu.attachChampionship(this.championship);
            if (this.modes) {
                this.menu.attachModes(this.modes);
            }
            if (this.career) {
                this.hud.renderCareerPanel(this.career);
                this.bindCareerControls();
                // Sync saved custom driver name to top nav profile on startup
                if (this.career.state.driverName && this.career.state.driverName !== 'Player Driver') {
                    const navName = document.getElementById('profile-name-text');
                    if (navName) navName.textContent = this.career.state.driverName.toUpperCase();
                }
            }

            this.menu.init({
                onSelectionChange: (track, car, selection) => {
                    this.applySelectionToScene(track, car, selection);
                },
                onSettingsChange: (settings) => {
                    this.applySettings(settings);
                },
            });

            // Auto-detect sensible default preset on first launch only (never overrides saved user choice)
            if (this.world3d && this.world3d.available && !global.localStorage.getItem(this.config.STORAGE_KEY)) {
                const rec = this.world3d.detectRecommendedQuality();
                this.menu.settings.graphicsQuality = rec;
                this.world3d.setGraphicsQuality(rec);
                this.menu.renderSettings();
            }

            global.addEventListener('resize', this.handleResize);
            this.handleResize();

            this.setState(this.GameState.MENU);
            this.lastTimestamp = performance.now();
            this.rafId = global.requestAnimationFrame(this.loop);
        }

        bindInputActions() {
            // Directional keyboard navigation for menus, tracks, garage, and pause
            this.input.onAction('accelerate', () => {
                if (this.state !== this.GameState.READY && this.state !== this.GameState.RACING) {
                    this.hud.handleDirectionalNav(this.state, -1);
                }
            });
            this.input.onAction('brake', () => {
                if (this.state !== this.GameState.READY && this.state !== this.GameState.RACING) {
                    this.hud.handleDirectionalNav(this.state, 1);
                }
            });
            this.input.onAction('steerLeft', () => {
                if (this.state === this.GameState.RACE_SELECT) {
                    this.hud.handleDirectionalNav(this.state, -1);
                }
            });
            this.input.onAction('steerRight', () => {
                if (this.state === this.GameState.RACE_SELECT) {
                    this.hud.handleDirectionalNav(this.state, 1);
                }
            });

            this.input.onAction('shiftUp', () => this.handleShiftUp());
            this.input.onAction('shiftDown', () => this.handleShiftDown());
            this.input.onAction('drs', () => this.handleToggleDrs());
            this.input.onAction('resetCar', () => this.resetCarToTrack());
            this.input.onAction('changeCamera', () => this.cycleCamera());

            this.input.onAction('pause', () => {
                if (this.hud.isControlsOpen()) return;
                if (
                    this.state === this.GameState.READY ||
                    this.state === this.GameState.RACING ||
                    this.state === this.GameState.PAUSED
                ) {
                    this.togglePause();
                }
            });

            this.input.onAction('escape', () => {
                if (this.hud.isResetConfirmOpen()) {
                    this.hud.closeResetConfirm();
                    return;
                }
                if (this.hud.isControlsOpen()) {
                    this.hud.closeControls();
                    return;
                }
                if (this.state === this.GameState.RACING || this.state === this.GameState.READY) {
                    this.togglePause();
                    return;
                }
                if (this.state === this.GameState.PAUSED) {
                    this.togglePause();
                    return;
                }
                if (this.state !== this.GameState.MENU) {
                    this.navigateBack();
                }
            });

            this.input.onAction('debugToggle', () => {
                this.showFps = !this.showFps;
                this.hud.setFpsVisible(this.showFps);
                this.menu.syncFpsSetting(this.showFps);
            });
        }

        navigateTo(nextState) {
            this.hud.closeControls();
            if (nextState === this.state) {
                return;
            }
            if (this.state !== this.GameState.PAUSED) {
                this.navigationHistory.push(this.state);
            }
            this.setState(nextState);
        }

        navigateBack() {
            this.hud.closeControls();
            if (this.navigationHistory.length > 0) {
                const previousState = this.navigationHistory.pop();
                this.setState(previousState);
                return;
            }
            this.setState(this.GameState.MENU);
        }

        applySelectionToScene(track, car, selection) {
            const teams = (UltimateF1.Data && UltimateF1.Data.TEAMS) || [];
            const playerCar = this.scene.cars.find((c) => c.isPlayer);
            if (playerCar && car) {
                playerCar.name = car.name;
                playerCar.number = car.number;
                playerCar.team = car.team;
                playerCar.primaryColor = car.primaryColor;
                playerCar.trimColor = car.trimColor;
                if (this.world3d && this.world3d.available) {
                    this.world3d.syncPlayerLivery(car);
                }
            }
            // Paint rival grid cars with real opponent team colors
            const rivals = teams.filter((t) => !car || t.id !== car.id);
            let rivalIdx = 0;
            this.scene.cars.forEach((c) => {
                if (!c.isPlayer && rivals[rivalIdx]) {
                    const rt = rivals[rivalIdx];
                    c.name = rt.carName;
                    c.team = rt.name;
                    c.primaryColor = rt.primaryColor;
                    c.trimColor = rt.trimColor;
                    rivalIdx += 1;
                }
            });
            if (track && this.scene.track) {
                this.scene.track.id = track.id;
                this.scene.track.name = track.name;
                this.scene.track.totalLaps = selection.laps;
            }
            if (this.scene.lapCounter && selection) {
                this.scene.lapCounter.totalLaps = selection.laps;
            }
            this.hud.updateSessionMeta({
                trackName: track ? `${track.gpName} · ${track.name}` : 'Silverstone Circuit',
                totalLaps: selection ? selection.laps : this.config.RACE.TOTAL_LAPS,
                units: this.menu.settings.units,
            });
        }

        applySettings(settings) {
            this.showFps = Boolean(settings.showFps);
            this.hud.setFpsVisible(this.showFps);
            if (this.garage && typeof this.garage.setUnits === 'function') {
                this.garage.setUnits(settings.units);
            }
            if (this.audio) {
                this.audio.setVolumes(settings);
            }
            if (this.world3d && this.world3d.available && settings.graphicsQuality) {
                this.world3d.setGraphicsQuality(settings.graphicsQuality);
            }
            this.hud.updateSessionMeta({
                units: settings.units,
            });
        }

        bindCareerControls() {
            const btnSaveName = document.getElementById('btn-save-driver-name');
            const nameInput = document.getElementById('garage-driver-name');
            if (btnSaveName && nameInput) {
                btnSaveName.addEventListener('click', () => {
                    const updated = this.career.setDriverName(nameInput.value);
                    const navName = document.getElementById('profile-name-text');
                    if (navName) navName.textContent = updated.toUpperCase();
                    this.menu.showToast(`Driver profile updated: ${updated}`);
                });
            }
            const btnOpenReset = document.getElementById('btn-open-reset-career');
            const btnYesReset = document.getElementById('btn-confirm-reset-yes');
            const btnCancelReset = document.getElementById('btn-confirm-reset-cancel');
            if (btnOpenReset) {
                btnOpenReset.addEventListener('click', () => this.hud.openResetConfirm());
            }
            if (btnCancelReset) {
                btnCancelReset.addEventListener('click', () => this.hud.closeResetConfirm());
            }
            if (btnYesReset) {
                btnYesReset.addEventListener('click', () => {
                    this.career.resetCareerProgress();
                    this.hud.renderCareerPanel(this.career);
                    this.hud.closeResetConfirm();
                    this.menu.showToast('Career progress reset to zero');
                });
            }
        }

        setState(nextState) {
            this.state = nextState;
            this.hud.setState(nextState);
        }

        enterReadyGrid() {
            this.hud.closeControls();
            if (this.state !== this.GameState.RACING && this.state !== this.GameState.PAUSED) {
                this.navigationHistory.push(this.state);
            }
            const sessionType = this.modes ? this.modes.startSelectedMode() : 'RACE';
            this.launchSession(sessionType, null);
        }

        launchSession(sessionType, gridOrder) {
            const circuit = this.menu.getSelectedTrack();
            const equipped = this.garage.getEquippedCar();
            const isSolo = sessionType === 'TIME_TRIAL' || sessionType === 'PRACTICE';
            const isQuali = sessionType === 'QUALIFYING';

            this.activeSessionType = sessionType;

            if (equipped && this.physics) {
                this.physics.applyPerformanceProfile(this.garage.getEffectiveStats(equipped.id));
            }
            if (this.world3d && this.world3d.available) {
                this.world3d.syncPlayerLivery(equipped);
                this.world3d.syncPlayerCompound(this.physics.compoundId);
                this.world3d.loadCircuit(circuit, this.scene.cars.filter((c) => !c.isPlayer));
                this.world3d.resize();
            }

            let spawn = null;
            if (circuit && this.ai) {
                spawn = this.ai.setupForCircuit(
                    circuit,
                    equipped ? equipped.id : 'ferrari',
                    UltimateF1.Data.TEAMS,
                    this.menu.selection.laps || 3,
                    {
                        soloMode: isSolo,
                        isQualifying: isQuali,
                        maxOpponents: this.modes ? this.modes.opponentCount : 5,
                        difficultyMultiplier: this.modes ? this.modes.getDifficultyMultiplier() : 1.0,
                        gridOrder,
                    }
                );
            }

            if (circuit && this.physics) {
                if (spawn) {
                    this.physics.x = spawn.x;
                    this.physics.y = spawn.y;
                    this.physics.angle = spawn.angle;
                    this.physics.resetMotionState();
                    this.physics.skidmarks = [];
                    this.physics.particles = [];
                    this.physics.tires = this.physics.createFreshTires();
                } else {
                    this.physics.placeAtCircuitStart(circuit);
                }
            }

            this.sessionTimeMs = 0;
            if (this.audio) {
                this.audio.init();
                this.audio.setVolumes(this.menu.settings);
                this.audio.playStartSignal(sessionType === 'RACE');
            }

            this.hud.configureSessionHud({
                sessionType,
                circuitName: circuit ? circuit.name : 'Silverstone Circuit',
                qualiTimeLeftSec: this.modes ? this.modes.qualiTimeLeftSec : 60,
            });
            this.hud.showFlagBanner(
                sessionType === 'RACE' ? 'GREEN FLAG · LIGHTS OUT' : `${sessionType.replace('_', ' ')} LIVE`,
                'flag-green'
            );
            this.setState(this.GameState.RACING);

            const label =
                sessionType === 'PRACTICE'
                    ? 'FREE PRACTICE — Test car & tyres, advance when ready'
                    : sessionType === 'QUALIFYING'
                        ? 'QUALIFYING — Set your fastest flying lap before time runs out!'
                        : sessionType === 'TIME_TRIAL'
                            ? 'TIME TRIAL — Beat your personal best lap time!'
                            : 'LIGHTS OUT — Drive with WASD / Arrows · E/Q Shift · F DRS';
            this.menu.showToast(label);
        }

        advanceWeekendSession() {
            if (!this.modes) {
                this.returnToMenu();
                return;
            }
            if (this.activeSessionType === 'PRACTICE') {
                this.modes.weekendPhase = 'QUALIFYING';
                this.modes.qualiTimeLeftSec = this.modes.qualiDurationSec;
                this.modes.playerQualiBestMs = null;
                this.launchSession('QUALIFYING', null);
                return;
            }
            if (this.activeSessionType === 'QUALIFYING') {
                this.endQualifyingSession();
                return;
            }
            if (this.activeSessionType === 'TIME_TRIAL') {
                this.menu.renderTrackGrid();
                this.returnToMenu();
            }
        }

        endQualifyingSession() {
            if (!this.modes) return;
            const circuit = this.menu.getSelectedTrack();
            const equipped = this.garage.getEquippedCar();
            const rivals = UltimateF1.Data.TEAMS.filter((t) => t.id !== equipped.id);
            const grid = this.modes.buildQualifyingGrid(
                circuit,
                equipped,
                rivals,
                this.modes.playerQualiBestMs
            );
            if (this.audio) {
                this.audio.updateEngine(null, false);
                this.audio.playLapChime(false);
            }
            this.input.reset();
            this.hud.showStartingGrid(circuit, grid);
            this.setState(this.GameState.QUALIFYING_GRID);
        }

        startMainRaceFromGrid() {
            if (this.modes) {
                this.modes.weekendPhase = 'RACE';
                if (this.career && this.modes.getPlayerGridSlot() === 1) {
                    const poleRewards = this.career.recordPolePosition();
                    this.hud.renderCareerPanel(this.career);
                    if (poleRewards.length > 0 && this.audio) {
                        this.audio.playAchievementChime();
                    }
                }
                this.launchSession('RACE', this.modes.qualiGrid);
            } else {
                this.launchSession('RACE', null);
            }
        }

        handleShiftUp() {
            if (this.state === this.GameState.RACING && this.physics) {
                if (this.physics.transmissionMode === 'AUTO') {
                    this.physics.setTransmissionMode('MANUAL');
                    this.menu.showToast('Transmission switched to MANUAL');
                }
                this.physics.shiftUp();
                if (this.audio) this.audio.playShift(true);
            }
        }

        handleShiftDown() {
            if (this.state === this.GameState.RACING && this.physics) {
                if (this.physics.transmissionMode === 'AUTO') {
                    this.physics.setTransmissionMode('MANUAL');
                    this.menu.showToast('Transmission switched to MANUAL');
                }
                this.physics.shiftDown();
                if (this.audio) this.audio.playShift(false);
            }
        }

        handleToggleTransmission() {
            if (!this.physics) return;
            const mode = this.physics.toggleTransmissionMode();
            this.menu.showToast(`Transmission: ${mode}`);
        }

        handleToggleDrs() {
            if (this.state !== this.GameState.RACING || !this.physics) return;
            const active = this.physics.toggleDrs();
            if (this.audio && (active || this.physics.drsAvailable)) {
                this.audio.playDrsBeep(active);
            }
            if (!active && !this.physics.drsAvailable) {
                this.menu.showToast('DRS unavailable — enter a green DRS zone');
            }
        }

        resetCarToTrack() {
            if (this.state !== this.GameState.RACING || !this.physics) return;
            this.physics.resetToTrack(this.menu.getSelectedTrack());
            this.menu.showToast('Car reset onto circuit centerline');
        }

        cycleCamera() {
            this.cameraIndex = (this.cameraIndex + 1) % this.cameraModes.length;
            if (this.state === this.GameState.RACING) {
                this.menu.showToast(`Camera: ${this.cameraModes[this.cameraIndex]}`);
            }
        }

        selectTireCompound(compoundId) {
            if (!this.physics) return;
            this.physics.setCompound(compoundId);
            if (this.world3d && this.world3d.available) {
                this.world3d.syncPlayerCompound(compoundId);
            }
            this.menu.showToast(`Fitted fresh ${compoundId} tires`);
        }

        returnToMenu() {
            this.hud.closeControls();
            this.navigationHistory = [];
            this.input.reset();
            this.setState(this.GameState.MENU);
        }

        togglePause() {
            if (this.state === this.GameState.RACING || this.state === this.GameState.READY) {
                this.setState(this.GameState.PAUSED);
            } else if (this.state === this.GameState.PAUSED) {
                this.setState(this.GameState.RACING);
            }
        }

        handleResize() {
            this.renderer.resize();
            if (this.world3d && this.world3d.available) {
                this.world3d.resize();
            }
        }

        /**
         * Core simulation step (clamped dt).
         * Future phases plug into the hooks below.
         */
        update(dt) {
            if (this.state === this.GameState.PAUSED) {
                return;
            }

            this.elapsedTime += dt;
            this.lastDt = dt;

            if (this.state === this.GameState.RACING && this.physics) {
                this.sessionTimeMs += dt * 1000;
                const circuit = this.menu.getSelectedTrack();
                this.physics.update(
                    dt,
                    {
                        throttle: this.input.getThrottleAxis(),
                        brake: this.input.getBrakeAxis(),
                        steer: this.input.getSteeringAxis(),
                        handbrake: this.input.getHandbrakeActive(),
                    },
                    circuit
                );

                // Qualifying countdown timer
                if (this.activeSessionType === 'QUALIFYING' && this.modes) {
                    this.modes.qualiTimeLeftSec = Math.max(0, this.modes.qualiTimeLeftSec - dt);
                    this.hud.configureSessionHud({
                        sessionType: 'QUALIFYING',
                        circuitName: circuit ? circuit.name : 'Silverstone Circuit',
                        qualiTimeLeftSec: this.modes.qualiTimeLeftSec,
                    });
                    if (this.modes.qualiTimeLeftSec <= 0) {
                        this.endQualifyingSession();
                        return;
                    }
                }

                // Update competitive AI opponents, collisions, laps & finish trigger
                if (this.ai) {
                    const events = this.ai.update(
                        dt,
                        circuit,
                        this.physics,
                        this.garage.getEquippedCar(),
                        this.sessionTimeMs
                    );
                    if (events.playerHit && this.audio) {
                        this.audio.playImpact(0.8);
                    }
                    if (events.lapCompleted) {
                        // Record Time Trial / Practice / Qualifying lap times
                        if (this.modes && this.ai.playerLastLapMs) {
                            const rec = this.modes.recordLapTime(circuit.id, this.ai.playerLastLapMs);
                            if (this.activeSessionType === 'QUALIFYING') {
                                if (
                                    this.modes.playerQualiBestMs === null ||
                                    this.ai.playerLastLapMs < this.modes.playerQualiBestMs
                                ) {
                                    this.modes.playerQualiBestMs = this.ai.playerLastLapMs;
                                }
                            }
                            if (rec.isNewRecord) {
                                this.menu.showToast(
                                    `NEW PERSONAL BEST: ${UltimateF1.LapCounter.formatTime(rec.bestMs)}`
                                );
                                this.menu.renderTrackGrid();
                            } else if (!events.raceFinished) {
                                this.menu.showToast(
                                    this.activeSessionType === 'RACE'
                                        ? `LAP ${this.ai.playerLap} / ${this.ai.totalLaps}`
                                        : `LAP ${UltimateF1.LapCounter.formatTime(this.ai.playerLastLapMs)}`
                                );
                            }
                        }
                        if (!events.raceFinished && this.audio) {
                            this.audio.playLapChime(false);
                        }
                    }

                    // Update live Lap Clock across ALL modes (Race, Practice, Time Trial, Qualifying)
                    if (this.modes) {
                        this.hud.updateLapClock({
                            currentMs: this.sessionTimeMs - this.ai.playerLapStartMs,
                            lastMs: this.ai.playerLastLapMs,
                            bestMs:
                                this.activeSessionType === 'QUALIFYING'
                                    ? this.modes.playerQualiBestMs
                                    : this.modes.getBestTime(circuit.id),
                            distanceAlongLap: this.physics ? this.physics.distanceAlongLap : 0,
                            totalLengthMeters: circuit ? circuit.actualLengthMeters : 5891,
                        });
                    }

                    this.hud.updateRaceTower(
                        this.ai.standings,
                        this.ai.playerLap,
                        this.ai.totalLaps
                    );
                    this.hud.updateIntervals(this.ai.standings);
                    if (events.raceFinished) {
                        this.finishRace(circuit);
                        return;
                    }
                }

                if (this.physics.frontLockup && this.audio && Math.random() < 0.08) {
                    this.audio.playTireLockup();
                }

                if (this.audio) {
                    this.audio.updateEngine(this.physics, true, false);
                }

                // Sync live car spatial state into HUD
                this.hud.updateDrivingTelemetry(this.physics, {
                    units: this.menu.settings.units,
                    sessionTimeMs: this.sessionTimeMs,
                    cameraMode: this.cameraModes[this.cameraIndex],
                });
            } else if (this.audio) {
                this.audio.updateEngine(null, false, this.state === this.GameState.PAUSED);
            }
        }

        finishRace(circuit) {
            const position = this.ai ? this.ai.getPlayerPosition() : 1;
            const creditRewards = [5000, 3500, 2500, 1800, 1200, 800];
            const creditsEarned = creditRewards[Math.max(0, Math.min(creditRewards.length - 1, position - 1))];
            const standings = this.ai ? this.ai.standings : [];
            const equipped = this.garage ? this.garage.getEquippedCar() : null;
            const penaltyMs = this.physics ? (this.physics.penaltySeconds || 0) * 1000 : 0;

            if (this.garage) {
                this.garage.addCredits(creditsEarned);
            }
            const pointsEarned = this.championship
                ? this.championship.applyRaceResults(standings)
                : 0;

            // Update REAL career statistics & check reward unlocks
            let unlockedRewards = [];
            let isChampion = false;
            if (this.career) {
                unlockedRewards = this.career.recordRaceFinish({
                    circuitName: circuit ? circuit.name : 'Silverstone Circuit',
                    teamName: equipped ? (equipped.teamShort || equipped.name) : 'Team',
                    position,
                    laps: this.ai ? this.ai.totalLaps : 3,
                    bestLapMs: this.ai ? this.ai.playerBestLapMs : null,
                    totalTimeMs: this.sessionTimeMs + penaltyMs,
                    points: pointsEarned,
                    credits: creditsEarned,
                });
                if (this.championship && this.championship.state.currentRound >= UltimateF1.Data.CIRCUITS.length) {
                    const topConstructor = Object.entries(this.championship.state.constructorPoints)
                        .sort((a, b) => b[1] - a[1])[0];
                    if (topConstructor && topConstructor[0] === this.championship.state.selectedTeamId) {
                        isChampion = true;
                        unlockedRewards = unlockedRewards.concat(this.career.recordChampionshipWin());
                    }
                }
                this.hud.renderCareerPanel(this.career);
            }

            if (this.audio) {
                this.audio.updateEngine(null, false, false);
                this.audio.playLapChime(true);
                if (unlockedRewards.length > 0) {
                    this.audio.playAchievementChime();
                }
            }

            this.input.reset();
            this.hud.showFinishResults({
                circuit,
                position,
                totalTimeMs: this.sessionTimeMs + penaltyMs,
                bestLapMs: this.ai ? this.ai.playerBestLapMs : null,
                creditsEarned,
                pointsEarned,
                standings,
                unlockedRewards,
                isChampion,
            });
            this.setState(this.GameState.FINISHED);
        }

        render() {
            const circuit = this.menu.getSelectedTrack();
            const isRacingView =
                this.state === this.GameState.RACING ||
                this.state === this.GameState.READY ||
                this.state === this.GameState.PAUSED;

            if (isRacingView && this.world3d && this.world3d.available) {
                this.world3d.renderFrame(
                    {
                        circuit,
                        cars: this.scene.cars,
                        opponents: this.ai ? this.ai.opponents : [],
                        physics: this.physics,
                        cameraMode: this.cameraModes[this.cameraIndex],
                        state: this.state,
                    },
                    this.state === this.GameState.PAUSED ? 0 : this.lastDt
                );
                this.hud.updateMinimap(circuit, this.physics, this.ai ? this.ai.opponents : []);
                return;
            }

            this.renderer.render({
                circuit,
                track: this.scene.track,
                cars: this.scene.cars,
                physics: this.physics,
                cameraMode: this.cameraModes[this.cameraIndex],
                time: this.elapsedTime,
                state: this.state,
                showFps: this.showFps,
                fps: this.currentFps,
            });

            if (isRacingView) {
                this.hud.updateMinimap(circuit, this.physics, this.ai ? this.ai.opponents : []);
            }
        }

        loop(timestamp) {
            const rawDt = (timestamp - this.lastTimestamp) / 1000;
            this.lastTimestamp = timestamp;
            const dt = Math.min(Math.max(rawDt, 0), this.config.MAX_DELTA_TIME);

            // Smooth FPS tracking
            if (rawDt > 0) {
                this.fpsFrames += 1;
                this.fpsAccum += rawDt;
                if (this.fpsAccum >= 0.4) {
                    this.currentFps = this.fpsFrames / this.fpsAccum;
                    this.fpsFrames = 0;
                    this.fpsAccum = 0;
                    this.hud.updateFps(this.currentFps);
                }
            }

            this.update(dt);
            this.render();

            this.rafId = global.requestAnimationFrame(this.loop);
        }

        destroy() {
            if (this.rafId !== null) {
                global.cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
            this.input.detach();
            global.removeEventListener('resize', this.handleResize);
        }
    }

    UltimateF1.GameController = GameController;

    document.addEventListener('DOMContentLoaded', () => {
        const game = new GameController();
        UltimateF1.instance = game;
        game.init();
    });
})(window);
