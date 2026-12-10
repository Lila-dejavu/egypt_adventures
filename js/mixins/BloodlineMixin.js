// BloodlineMixin: applies and safely swaps bloodline modifiers on player state
(function(){
    const BloodlineMixin = {
        /**
         * Cleanly reverse previously applied bloodline modifiers before swapping bloodlines
         */
        removeBloodlineModifiers(){
            try{
                if(!this.player) return;
                const applied = this.player._appliedBloodlineMods;
                if(!applied || typeof applied !== 'object') return;

                Object.keys(applied).forEach(k => {
                    const v = applied[k];
                    if(k === 'max_mana' && typeof v === 'number'){
                        this.player.max_mana = Math.max(0, (this.player.max_mana || 0) - v);
                        this.player.mana = Math.min(this.player.mana || 0, this.player.max_mana);
                    } else if(k === 'max_stamina' && typeof v === 'number'){
                        this.player.max_stamina = Math.max(10, (this.player.max_stamina || 0) - v);
                        this.player.stamina = Math.min(this.player.stamina || 0, this.player.max_stamina);
                    } else if(k === 'max_hp' && typeof v === 'number'){
                        this.player.max_hp = Math.max(20, (this.player.max_hp || 0) - v);
                        this.player.hp = Math.max(1, Math.min(this.player.hp || 1, this.player.max_hp));
                    } else if(k === 'start_shield' && typeof v === 'number'){
                        this.player.shield = Math.max(0, (this.player.shield || 0) - v);
                    } else if(typeof v === 'number'){
                        this.player[k] = Number(((this.player[k] || 0) - v).toFixed(4));
                    } else if(typeof v === 'boolean'){
                        delete this.player[k];
                    }
                });
                delete this.player._appliedBloodlineMods;
            }catch(e){ console.warn('removeBloodlineModifiers failed', e); }
        },

        applyBloodlineModifiers(bloodline){
            try{
                if(!bloodline || !this.player) return;
                // Reverse any previous bloodline modifiers so swapping never double-stacks
                this.removeBloodlineModifiers();

                // store canonical bloodline on player (engine expects .bloodline)
                this.player.bloodline = bloodline;
                // compatibility for test harness which uses selectedBloodline
                this.player.selectedBloodline = bloodline;

                const m = bloodline.modifiers || {};
                const applied = {};

                if(typeof m.max_mana === 'number'){
                    this.player.max_mana = (this.player.max_mana || 0) + m.max_mana;
                    this.player.mana = Math.min(this.player.max_mana, (this.player.mana || 0) + m.max_mana);
                    applied.max_mana = m.max_mana;
                }
                if(typeof m.max_stamina === 'number'){
                    this.player.max_stamina = (this.player.max_stamina || 0) + m.max_stamina;
                    this.player.stamina = Math.min(this.player.max_stamina, (this.player.stamina || 0) + m.max_stamina);
                    applied.max_stamina = m.max_stamina;
                }
                if(typeof m.max_hp === 'number'){
                    this.player.max_hp = (this.player.max_hp || 0) + m.max_hp;
                    this.player.hp = (this.player.hp || 0) + m.max_hp;
                    applied.max_hp = m.max_hp;
                }
                if(typeof m.start_shield === 'number'){
                    this.player.shield = (this.player.shield || 0) + m.start_shield;
                    applied.start_shield = m.start_shield;
                }

                // Generic additive numeric modifiers commonly used in bloodline definitions
                const numericKeys = ['attack','attack_pct','spell_damage_pct','damage_taken_pct','crit_chance','hpRegenPerTurn','stacking_attack_pct','low_hp_attack_pct','after_skill_next_attack_pct','cooldown_pct'];
                numericKeys.forEach(k => {
                    if(typeof m[k] === 'number'){
                        this.player[k] = Number(((this.player[k] || 0) + m[k]).toFixed(4));
                        applied[k] = m[k];
                    }
                });

                // Copy any other modifiers not explicitly listed (numbers add, booleans set)
                Object.keys(m).forEach(k => {
                    if(numericKeys.includes(k) || ['max_mana','max_stamina','max_hp','start_shield'].includes(k)) return;
                    const v = m[k];
                    if(typeof v === 'number'){
                        this.player[k] = Number(((this.player[k] || 0) + v).toFixed(4));
                        applied[k] = v;
                    } else if(typeof v === 'boolean'){
                        this.player[k] = v;
                        applied[k] = v;
                    }
                });

                this.player._appliedBloodlineMods = applied;

                // Persist flags for other systems to inspect (some systems read player.bloodline.flags)
                if(bloodline.flags) this.player.bloodline.flags = bloodline.flags;

                if(typeof this.updateStatus === 'function') this.updateStatus();
            }catch(e){ console.warn('applyBloodlineModifiers failed', e); }
        }
    };

    window.BloodlineMixin = BloodlineMixin;
})();
