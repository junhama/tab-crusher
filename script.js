/**
 * Tab Crusher V1 — ブラウザタブを討伐するメタカジュアルゲーム
 * PWA · localStorage永続化 · ダンジョンモード対応
 */
'use strict';

class TabCrusher {
    constructor() {
        // DOM refs
        this.monsterSprite = document.getElementById('monster-sprite');
        this.monsterName = document.getElementById('monster-name');
        this.monsterHp = document.getElementById('monster-hp');
        this.monsterAtk = document.getElementById('monster-atk');
        this.hpFill = document.getElementById('hp-fill');
        this.tabCount = document.getElementById('tab-count');
        this.playerLevel = document.getElementById('player-level');
        this.playerExp = document.getElementById('player-exp');
        this.nextLevelExp = document.getElementById('next-level-exp');
        this.expFill = document.getElementById('exp-fill');
        this.totalSlain = document.getElementById('total-slain');
        this.titleDisplay = document.getElementById('title-display');
        this.todayClosed = document.getElementById('today-closed');
        this.weekClosed = document.getElementById('week-closed');
        this.totalClosed = document.getElementById('total-closed');
        this.maxCombo = document.getElementById('max-combo');
        this.hitEffect = document.getElementById('hit-effect');
        this.dungeonTimer = document.getElementById('dungeon-timer');
        this.dungeonCombo = document.getElementById('dungeon-combo');
        this.dungeonHighscore = document.getElementById('dungeon-highscore');

        // State
        this.state = {
            tabs: 0,
            level: 1,
            exp: 0,
            slain: 0,
            todayClosed: 0,
            weekClosed: 0,
            totalClosed: 0,
            maxCombo: 0,
            lastDate: '',
            lastWeekStart: '',
        };

        this.dungeonActive = false;
        this.dungeonTimeLeft = 30;
        this.dungeonComboCount = 0;
        this.dungeonInterval = null;
        this.dungeonHighscoreVal = 0;

        this.MONSTERS = ['👾', '🦎', '🐉', '👹', '💀', '🕷️', '🦂', '🧟', '🦇', '🐙'];
        this.TITLES = [
            { min: 0, title: '👤 ルーキー' },
            { min: 10, title: '🗡️ タブスレイヤー' },
            { min: 30, title: '⚔️ タブハンター' },
            { min: 60, title: '👑 タブキング' },
            { min: 100, title: '🔥 タブレジェンド' },
            { min: 200, title: '🌟 タブゴッド' },
        ];
        this.EXP_PER_TAB = 10;
        this.EXP_PER_LEVEL_BASE = 100;
        this.DUNGEON_TIME = 30;

        this.load();
        this.syncMonster();
        this.bindEvents();
    }

    get expToNextLevel() {
        return this.EXP_PER_LEVEL_BASE + (this.state.level - 1) * 20;
    }

    bindEvents() {
        document.getElementById('sim-add-tab').addEventListener('click', () => this.addTabs(1));
        document.getElementById('sim-close-tab').addEventListener('click', () => this.closeTab());
        document.getElementById('sim-add-5').addEventListener('click', () => this.addTabs(5));
        document.getElementById('sim-close-all').addEventListener('click', () => this.closeAll());
        document.getElementById('dungeon-start-btn').addEventListener('click', () => this.startDungeon());
    }

    // ---- Tab Management ----
    addTabs(n) {
        if (this.dungeonActive) return;
        this.state.tabs += n;
        this.syncMonster();
        this.save();
    }

    closeTab() {
        if (this.state.tabs <= 0) return;
        this.state.tabs--;
        this.state.slain++;
        this.state.totalClosed++;
        this.state.exp += this.EXP_PER_TAB;

        // Daily/weekly tracking
        this.updateDateTracking();

        // Dungeon combo
        if (this.dungeonActive) {
            this.dungeonComboCount++;
            this.dungeonCombo.textContent = this.dungeonComboCount;
            if (this.dungeonComboCount > this.dungeonHighscoreVal) {
                this.dungeonHighscoreVal = this.dungeonComboCount;
                this.dungeonHighscore.textContent = this.dungeonHighscoreVal;
            }
        }

        // Update state max combo
        if (this.dungeonComboCount > this.state.maxCombo) {
            this.state.maxCombo = this.dungeonComboCount;
        }

        // Hit effects
        this.monsterSprite.classList.remove('hit');
        void this.monsterSprite.offsetWidth;
        this.monsterSprite.classList.add('hit');
        this.hitEffect.classList.add('active');
        setTimeout(() => this.hitEffect.classList.remove('active'), 150);

        // Check level up
        this.checkLevelUp();
        this.syncMonster();
        this.save();
    }

    closeAll() {
        if (this.dungeonActive) return;
        const count = this.state.tabs;
        if (count <= 0) return;
        this.state.tabs = 0;
        this.state.slain += count;
        this.state.totalClosed += count;
        this.state.exp += count * this.EXP_PER_TAB;

        this.updateDateTracking();

        // Combo in close-all counts as 1 big hit
        this.monsterSprite.classList.remove('hit');
        void this.monsterSprite.offsetWidth;
        this.monsterSprite.classList.add('hit');
        this.hitEffect.classList.add('active');
        setTimeout(() => this.hitEffect.classList.remove('active'), 300);

        this.checkLevelUp();
        this.syncMonster();
        this.save();
    }

    // ---- Level & Progression ----
    checkLevelUp() {
        while (this.state.exp >= this.expToNextLevel) {
            this.state.exp -= this.expToNextLevel;
            this.state.level++;
            // Flash level up
            this.showLevelUp();
        }
    }

    showLevelUp() {
        this.playerLevel.style.color = '#f1c40f';
        setTimeout(() => {
            this.playerLevel.style.color = '';
        }, 1000);
    }

    getTitle() {
        let t = this.TITLES[0].title;
        for (const ti of this.TITLES) {
            if (this.state.slain >= ti.min) t = ti.title;
        }
        return t;
    }

    // ---- Monster Sync ----
    syncMonster() {
        this.tabCount.textContent = this.state.tabs;

        const hp = this.state.tabs;
        const atk = Math.max(1, Math.floor(this.state.tabs * 0.5));
        this.monsterHp.textContent = hp;
        this.monsterAtk.textContent = atk;

        // HP bar (max display 50 tabs)
        const pct = Math.min(100, (hp / 50) * 100);
        this.hpFill.style.width = pct + '%';

        // Monster size based on HP
        const size = Math.min(5, 1 + hp * 0.04);
        this.monsterSprite.style.transform = `scale(${size})`;

        // Monster sprite changes appearance based on HP
        const idx = Math.min(this.MONSTERS.length - 1, Math.floor(hp / 5));
        this.monsterSprite.textContent = this.MONSTERS[idx] || '👾';
        this.monsterName.textContent = hp > 0 ? `Lv.${hp} 開タブモンスター` : '🛡️ タブなし・平和';

        // Player stats
        this.playerLevel.textContent = this.state.level;
        this.playerExp.textContent = this.state.exp;
        this.nextLevelExp.textContent = this.expToNextLevel - this.state.exp;
        this.totalSlain.textContent = this.state.slain;

        const expPct = Math.min(100, (this.state.exp / this.expToNextLevel) * 100);
        this.expFill.style.width = expPct + '%';

        this.titleDisplay.textContent = this.getTitle();
    }

    // ---- Date Tracking ----
    updateDateTracking() {
        const today = new Date().toISOString().slice(0, 10);
        const weekStart = this.getWeekStart();

        if (this.state.lastDate !== today) {
            this.state.todayClosed = 0;
            this.state.lastDate = today;
        }
        this.state.todayClosed++;

        if (this.state.lastWeekStart !== weekStart) {
            this.state.weekClosed = 0;
            this.state.lastWeekStart = weekStart;
        }
        this.state.weekClosed++;

        // Update dashboard
        this.todayClosed.textContent = this.state.todayClosed;
        this.weekClosed.textContent = this.state.weekClosed;
        this.totalClosed.textContent = this.state.totalClosed;
        this.maxCombo.textContent = this.state.maxCombo;
    }

    getWeekStart() {
        const d = new Date();
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        d.setDate(diff);
        return d.toISOString().slice(0, 10);
    }

    // ---- Dungeon Mode ----
    startDungeon() {
        if (this.dungeonActive) return;
        this.dungeonActive = true;
        this.dungeonComboCount = 0;
        this.dungeonTimeLeft = this.DUNGEON_TIME;
        this.dungeonTimer.textContent = this.dungeonTimeLeft;
        this.dungeonCombo.textContent = '0';
        document.getElementById('dungeon-start-btn').disabled = true;
        document.getElementById('dungeon-start-btn').textContent = '⚔️ チャレンジ中...';

        // Add many tabs for dungeon mode
        this.state.tabs += 15;
        this.syncMonster();

        this.dungeonInterval = setInterval(() => {
            this.dungeonTimeLeft--;
            this.dungeonTimer.textContent = this.dungeonTimeLeft;
            if (this.dungeonTimeLeft <= 0) {
                this.endDungeon();
            }
        }, 1000);
    }

    endDungeon() {
        this.dungeonActive = false;
        clearInterval(this.dungeonInterval);
        this.dungeonInterval = null;
        document.getElementById('dungeon-start-btn').disabled = false;
        document.getElementById('dungeon-start-btn').textContent = '🏰 ダンジョン開始';

        // Update highscore
        if (this.dungeonHighscoreVal > this.state.maxCombo) {
            this.state.maxCombo = this.dungeonHighscoreVal;
        }

        // Save progress
        this.save();
        this.syncMonster();
        alert(`⚔️ ダンジョン終了！\n連続討伐: ${this.dungeonComboCount}\n最高記録: ${this.dungeonHighscoreVal}`);
    }

    // ---- Persistence ----
    load() {
        try {
            const data = JSON.parse(localStorage.getItem('tabCrusherData'));
            if (data) {
                this.state = { ...this.state, ...data };
                this.dungeonHighscoreVal = this.state.maxCombo;
                this.dungeonHighscore.textContent = this.dungeonHighscoreVal;
                this.todayClosed.textContent = this.state.todayClosed;
                this.weekClosed.textContent = this.state.weekClosed;
                this.totalClosed.textContent = this.state.totalClosed;
                this.maxCombo.textContent = this.state.maxCombo;
                // Reset date tracking if day changed
                const today = new Date().toISOString().slice(0, 10);
                const weekStart = this.getWeekStart();
                if (this.state.lastDate !== today) {
                    this.state.todayClosed = 0;
                    this.todayClosed.textContent = '0';
                }
                if (this.state.lastWeekStart !== weekStart) {
                    this.state.weekClosed = 0;
                    this.weekClosed.textContent = '0';
                }
            }
        } catch (e) { /* ignore */ }
    }

    save() {
        try {
            localStorage.setItem('tabCrusherData', JSON.stringify(this.state));
        } catch (e) { /* ignore */ }
    }
}

document.addEventListener('DOMContentLoaded', () => new TabCrusher());