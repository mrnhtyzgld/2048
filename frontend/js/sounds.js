/**
 * 2048 Game - Sound Manager
 */

class SoundManager {
    constructor() {
        this.enabled = true;
        this.volume = 0.5;
        this.sounds = {};
        this.audioContext = null;
        this.initialized = false;
    }

    /**
     * Initialize audio context (must be called after user interaction)
     */
    init() {
        if (this.initialized) return;
        
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
            this.createSynthSounds();
        } catch (e) {
            console.warn('Web Audio API not supported:', e);
        }
    }

    /**
     * Create synthesized sounds (no external files needed)
     */
    createSynthSounds() {
        // Move sound - short click
        this.sounds.move = () => this.playTone(300, 0.05, 'sine');
        
        // Merge sound - pleasant chord
        this.sounds.merge = () => this.playChord([440, 554, 659], 0.15);
        
        // Win sound - triumphant fanfare
        this.sounds.win = () => this.playMelody([523, 659, 784, 1047], 0.2);
        
        // Lose sound - descending tones
        this.sounds.lose = () => this.playMelody([440, 349, 294, 220], 0.25);
        
        // Undo sound
        this.sounds.undo = () => this.playTone(200, 0.1, 'triangle');
        
        // Click sound
        this.sounds.click = () => this.playTone(800, 0.03, 'sine');
        
        // New tile sound
        this.sounds.newTile = () => this.playTone(600, 0.08, 'sine');
    }

    /**
     * Play a single tone
     */
    playTone(frequency, duration, type = 'sine') {
        if (!this.enabled || !this.audioContext) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.type = type;
        oscillator.frequency.value = frequency;

        gainNode.gain.setValueAtTime(this.volume * 0.3, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(
            0.01,
            this.audioContext.currentTime + duration
        );

        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + duration);
    }

    /**
     * Play a chord (multiple tones simultaneously)
     */
    playChord(frequencies, duration) {
        if (!this.enabled || !this.audioContext) return;

        frequencies.forEach((freq, index) => {
            setTimeout(() => this.playTone(freq, duration, 'sine'), index * 30);
        });
    }

    /**
     * Play a melody (sequential tones)
     */
    playMelody(frequencies, noteDuration) {
        if (!this.enabled || !this.audioContext) return;

        frequencies.forEach((freq, index) => {
            setTimeout(() => this.playTone(freq, noteDuration, 'sine'), index * (noteDuration * 1000));
        });
    }

    /**
     * Play a specific sound
     */
    play(soundName) {
        if (!this.enabled) return;
        
        // Initialize on first play (requires user interaction)
        if (!this.initialized) {
            this.init();
        }

        const sound = this.sounds[soundName];
        if (sound && typeof sound === 'function') {
            sound();
        }
    }

    /**
     * Set enabled state
     */
    setEnabled(enabled) {
        this.enabled = enabled;
    }

    /**
     * Set volume (0-1)
     */
    setVolume(volume) {
        this.volume = Utils.clamp(volume, 0, 1);
    }

    /**
     * Get current settings
     */
    getSettings() {
        return {
            enabled: this.enabled,
            volume: this.volume
        };
    }

    /**
     * Apply settings
     */
    applySettings(settings) {
        if (settings.enabled !== undefined) {
            this.setEnabled(settings.enabled);
        }
        if (settings.volume !== undefined) {
            this.setVolume(settings.volume);
        }
    }
}

// Create global sound manager instance
const soundManager = new SoundManager();
