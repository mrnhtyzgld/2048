/**
 * 2048 Game - Settings Manager
 */

class SettingsManager {
    constructor() {
        this.defaults = {
            boardSize: 4,
            targetNumber: 2048,
            soundEnabled: true,
            soundVolume: 50,
            animationsEnabled: true,
            animationSpeed: 'normal',
            undoEnabled: true,
            undoLimit: 0, // 0 = unlimited
            aiSpeed: 'normal',
            theme: 'auto',
            colorScheme: 'classic',
            autoSave: true,
            showHints: false,
            vibrationEnabled: true
        };

        this.settings = { ...this.defaults };
        this.eventEmitter = Utils.createEventEmitter();
        
        // AI speed mapping (in milliseconds)
        this.aiSpeedMap = {
            slow: 1000,
            normal: 500,
            fast: 200,
            instant: 50
        };

        // Animation duration mapping
        this.animationSpeedMap = {
            slow: 300,
            normal: 150,
            fast: 80
        };
    }

    /**
     * Initialize settings from localStorage
     */
    init() {
        this.load();
        this.applyToDOM();
        this.setupSystemThemeListener();
    }

    /**
     * Load settings from localStorage
     */
    load() {
        const saved = Utils.storage.get('game2048_settings');
        if (saved) {
            this.settings = { ...this.defaults, ...saved };
        }
    }

    /**
     * Save settings to localStorage
     */
    save() {
        Utils.storage.set('game2048_settings', this.settings);
        this.eventEmitter.emit('settingsChanged', this.settings);
    }

    /**
     * Get a setting value
     */
    get(key) {
        return this.settings[key];
    }

    /**
     * Set a setting value
     */
    set(key, value) {
        if (this.settings[key] !== value) {
            this.settings[key] = value;
            this.applyToDOM();
            this.save();
            this.eventEmitter.emit('settingChanged', { key, value });
        }
    }

    /**
     * Update multiple settings at once
     */
    update(newSettings) {
        Object.assign(this.settings, newSettings);
        this.applyToDOM();
        this.save();
    }

    /**
     * Reset to defaults
     */
    reset() {
        this.settings = { ...this.defaults };
        this.applyToDOM();
        this.save();
    }

    /**
     * Get all settings
     */
    getAll() {
        return { ...this.settings };
    }

    /**
     * Apply settings to DOM
     */
    applyToDOM() {
        const root = document.documentElement;
        const body = document.body;

        // Theme
        let theme = this.settings.theme;
        if (theme === 'auto') {
            theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        }
        root.setAttribute('data-theme', theme);

        // Color scheme
        root.setAttribute('data-color-scheme', this.settings.colorScheme);

        // Animations
        root.setAttribute('data-animations', this.settings.animationsEnabled.toString());
        root.setAttribute('data-animation-speed', this.settings.animationSpeed);

        // Apply animation duration CSS variable
        const duration = this.animationSpeedMap[this.settings.animationSpeed] || 150;
        Utils.setCSSVariable('--animation-duration', `${duration}ms`);

        // Apply sound settings
        soundManager.applySettings({
            enabled: this.settings.soundEnabled,
            volume: this.settings.soundVolume / 100
        });
    }

    /**
     * Setup system theme listener
     */
    setupSystemThemeListener() {
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        mediaQuery.addEventListener('change', () => {
            if (this.settings.theme === 'auto') {
                this.applyToDOM();
            }
        });
    }

    /**
     * Get AI delay based on speed setting
     */
    getAIDelay() {
        return this.aiSpeedMap[this.settings.aiSpeed] || 500;
    }

    /**
     * Get animation duration
     */
    getAnimationDuration() {
        if (!this.settings.animationsEnabled) return 0;
        return this.animationSpeedMap[this.settings.animationSpeed] || 150;
    }

    /**
     * Subscribe to settings changes
     */
    onChange(callback) {
        return this.eventEmitter.on('settingsChanged', callback);
    }

    /**
     * Subscribe to single setting change
     */
    onSettingChange(callback) {
        return this.eventEmitter.on('settingChanged', callback);
    }

    /**
     * Populate settings modal with current values
     */
    populateModal() {
        // Board size
        const boardSizeSlider = document.getElementById('board-size');
        const boardSizeValue = document.getElementById('board-size-value');
        if (boardSizeSlider && boardSizeValue) {
            boardSizeSlider.value = this.settings.boardSize;
            boardSizeValue.textContent = `${this.settings.boardSize}×${this.settings.boardSize}`;
        }

        // Target number
        const targetSelect = document.getElementById('target-number');
        if (targetSelect) {
            targetSelect.value = this.settings.targetNumber;
        }

        // Sound enabled
        const soundCheckbox = document.getElementById('sound-enabled');
        if (soundCheckbox) {
            soundCheckbox.checked = this.settings.soundEnabled;
        }

        // Sound volume
        const volumeSlider = document.getElementById('sound-volume');
        const volumeValue = document.getElementById('volume-value');
        if (volumeSlider && volumeValue) {
            volumeSlider.value = this.settings.soundVolume;
            volumeValue.textContent = `${this.settings.soundVolume}%`;
        }

        // Volume group visibility
        const volumeGroup = document.getElementById('volume-group');
        if (volumeGroup) {
            volumeGroup.style.display = this.settings.soundEnabled ? 'flex' : 'none';
        }

        // Animations enabled
        const animationsCheckbox = document.getElementById('animations-enabled');
        if (animationsCheckbox) {
            animationsCheckbox.checked = this.settings.animationsEnabled;
        }

        // Animation speed
        const animationSpeedSelect = document.getElementById('animation-speed');
        if (animationSpeedSelect) {
            animationSpeedSelect.value = this.settings.animationSpeed;
        }

        // Animation speed group visibility
        const animationSpeedGroup = document.getElementById('animation-speed-group');
        if (animationSpeedGroup) {
            animationSpeedGroup.style.display = this.settings.animationsEnabled ? 'flex' : 'none';
        }

        // Undo enabled
        const undoCheckbox = document.getElementById('undo-enabled');
        if (undoCheckbox) {
            undoCheckbox.checked = this.settings.undoEnabled;
        }

        // Undo limit
        const undoLimitSelect = document.getElementById('undo-limit');
        if (undoLimitSelect) {
            undoLimitSelect.value = this.settings.undoLimit;
        }

        // Undo limit group visibility
        const undoLimitGroup = document.getElementById('undo-limit-group');
        if (undoLimitGroup) {
            undoLimitGroup.style.display = this.settings.undoEnabled ? 'flex' : 'none';
        }

        // AI speed
        const aiSpeedSelect = document.getElementById('ai-speed');
        if (aiSpeedSelect) {
            aiSpeedSelect.value = this.settings.aiSpeed;
        }

        // Theme
        const themeSelect = document.getElementById('theme');
        if (themeSelect) {
            themeSelect.value = this.settings.theme;
        }

        // Color scheme
        const colorSchemeSelect = document.getElementById('color-scheme');
        if (colorSchemeSelect) {
            colorSchemeSelect.value = this.settings.colorScheme;
        }

        // Auto save
        const autoSaveCheckbox = document.getElementById('auto-save');
        if (autoSaveCheckbox) {
            autoSaveCheckbox.checked = this.settings.autoSave;
        }

        // Show hints
        const showHintsCheckbox = document.getElementById('show-hints');
        if (showHintsCheckbox) {
            showHintsCheckbox.checked = this.settings.showHints;
        }

        // Vibration
        const vibrationCheckbox = document.getElementById('vibration-enabled');
        if (vibrationCheckbox) {
            vibrationCheckbox.checked = this.settings.vibrationEnabled;
        }
    }

    /**
     * Gather settings from modal inputs
     */
    gatherFromModal() {
        const newSettings = {};

        // Board size
        const boardSizeSlider = document.getElementById('board-size');
        if (boardSizeSlider) {
            newSettings.boardSize = parseInt(boardSizeSlider.value, 10);
        }

        // Target number
        const targetSelect = document.getElementById('target-number');
        if (targetSelect) {
            newSettings.targetNumber = parseInt(targetSelect.value, 10);
        }

        // Sound enabled
        const soundCheckbox = document.getElementById('sound-enabled');
        if (soundCheckbox) {
            newSettings.soundEnabled = soundCheckbox.checked;
        }

        // Sound volume
        const volumeSlider = document.getElementById('sound-volume');
        if (volumeSlider) {
            newSettings.soundVolume = parseInt(volumeSlider.value, 10);
        }

        // Animations enabled
        const animationsCheckbox = document.getElementById('animations-enabled');
        if (animationsCheckbox) {
            newSettings.animationsEnabled = animationsCheckbox.checked;
        }

        // Animation speed
        const animationSpeedSelect = document.getElementById('animation-speed');
        if (animationSpeedSelect) {
            newSettings.animationSpeed = animationSpeedSelect.value;
        }

        // Undo enabled
        const undoCheckbox = document.getElementById('undo-enabled');
        if (undoCheckbox) {
            newSettings.undoEnabled = undoCheckbox.checked;
        }

        // Undo limit
        const undoLimitSelect = document.getElementById('undo-limit');
        if (undoLimitSelect) {
            newSettings.undoLimit = parseInt(undoLimitSelect.value, 10);
        }

        // AI speed
        const aiSpeedSelect = document.getElementById('ai-speed');
        if (aiSpeedSelect) {
            newSettings.aiSpeed = aiSpeedSelect.value;
        }

        // Theme
        const themeSelect = document.getElementById('theme');
        if (themeSelect) {
            newSettings.theme = themeSelect.value;
        }

        // Color scheme
        const colorSchemeSelect = document.getElementById('color-scheme');
        if (colorSchemeSelect) {
            newSettings.colorScheme = colorSchemeSelect.value;
        }

        // Auto save
        const autoSaveCheckbox = document.getElementById('auto-save');
        if (autoSaveCheckbox) {
            newSettings.autoSave = autoSaveCheckbox.checked;
        }

        // Show hints
        const showHintsCheckbox = document.getElementById('show-hints');
        if (showHintsCheckbox) {
            newSettings.showHints = showHintsCheckbox.checked;
        }

        // Vibration
        const vibrationCheckbox = document.getElementById('vibration-enabled');
        if (vibrationCheckbox) {
            newSettings.vibrationEnabled = vibrationCheckbox.checked;
        }

        return newSettings;
    }
}

// Create global settings manager instance
const settingsManager = new SettingsManager();
