/*:
 * @target MZ
 * @plugindesc 血包與慢速回血。受傷後暫停回血，避免戰鬥中被回滿。
 * @author MATH ARPG
 *
 * @help
 * 道具 7 血包回復 50 HP，道具 8 大血包回復 100 HP。
 * 快捷欄 Item 格的按鍵是 G（選項裡的「Use Item」）。
 * 有大血包時，這一格會優先放大血包。
 * 沒受傷時每秒回復 1 HP。受傷後 2 秒內不回血。
 * 角色滿血大約 150，從空血慢慢回到滿大約要 2 分半。
 * 畫面上的血包鍵會顯示還剩幾個。
 * 泉水已封閉，不再免費回血。
 */
(() => {
    const SMALL_PACK_ID = 7;
    const LARGE_PACK_ID = 8;
    const REGEN_FRAMES = 60;
    const HURT_PAUSE_FRAMES = 120;

    function isHealthPack(item) {
        return !!(item && DataManager.isItem(item) && (item.id === SMALL_PACK_ID || item.id === LARGE_PACK_ID));
    }

    function bestPackId() {
        const large = $dataItems[LARGE_PACK_ID];
        const small = $dataItems[SMALL_PACK_ID];
        if (large && $gameParty.numItems(large) > 0) return LARGE_PACK_ID;
        if (small && $gameParty.numItems(small) > 0) return SMALL_PACK_ID;
        return 0;
    }

    function itemSlot() {
        const hotbar = window.HendrixHUDHotbar;
        const slots = hotbar && hotbar._slots;
        if (!slots) return null;
        for (let i = 0; i < slots.length; i++) {
            const slot = slots[i];
            const values = [];
            for (const key in slot) values.push(slot[key]);
            if (values.indexOf("item_only") >= 0) return slot;
        }
        return null;
    }

    function equipBestPack() {
        const hotbar = window.HendrixHUDHotbar;
        const slot = itemSlot();
        const packId = bestPackId();
        if (!hotbar || !slot || !packId) return;
        slot.type = "item";
        slot.dataId = packId;
        if (typeof hotbar.setSlotData === "function" && slot.id != null) {
            hotbar.setSlotData(slot.id, "item", packId);
        }
    }

    window.MATH_equipBestHealthPack = equipBestPack;

    window.MATH_useSpring = function() {
        $gameVariables.setValue(75, 3);
        $gameMessage.add("這口泉已經封了，不會再免費回血。");
        $gameMessage.add("要補血就按畫面上的血包鍵。不夠的話，去商店買。回血是你自己的取捨。");
    };

    const _Game_Party_gainItem = Game_Party.prototype.gainItem;
    Game_Party.prototype.gainItem = function(item, amount, includeEquip) {
        _Game_Party_gainItem.call(this, item, amount, includeEquip);
        if (isHealthPack(item)) equipBestPack();
    };

    const _Game_Actor_gainHp = Game_Actor.prototype.gainHp;
    Game_Actor.prototype.gainHp = function(value) {
        if (value < 0 && $gameParty && this === $gameParty.leader()) {
            this._mathLastHurtFrame = Graphics.frameCount;
            this._mathRegenAcc = 0;
        }
        _Game_Actor_gainHp.call(this, value);
    };

    function giveStarterPacks() {
        if (!$gameSystem || $gameSystem._mathGaveStarterPacks) return;
        if (!$dataItems || !$dataItems[SMALL_PACK_ID]) return;
        $gameSystem._mathGaveStarterPacks = true;
        $gameParty.gainItem($dataItems[SMALL_PACK_ID], 2);
        equipBestPack();
    }

    function slottedPackCount(slot) {
        if (!slot || slot.type !== "item") return 0;
        const item = $dataItems[Number(slot.dataId)];
        return item ? $gameParty.numItems(item) : 0;
    }

    function ensureSlot() {
        const slot = itemSlot();
        if (!slot || !bestPackId()) return;
        if (slottedPackCount(slot) <= 0) equipBestPack();
    }

    function regenTick() {
        const actor = $gameParty.leader();
        if (!actor || !actor.isAlive() || actor.hp >= actor.mhp) return;
        const hurtFrame = actor._mathLastHurtFrame || 0;
        if (hurtFrame > 0 && Graphics.frameCount - hurtFrame < HURT_PAUSE_FRAMES) return;
        actor._mathRegenAcc = (actor._mathRegenAcc || 0) + 1;
        if (actor._mathRegenAcc < REGEN_FRAMES) return;
        actor._mathRegenAcc = 0;
        actor.gainHp(1);
    }

    const _Scene_Map_update = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        _Scene_Map_update.call(this);
        ensureSlot();
        regenTick();
    };

    const _Scene_Map_onMapLoaded = Scene_Map.prototype.onMapLoaded;
    Scene_Map.prototype.onMapLoaded = function() {
        _Scene_Map_onMapLoaded.call(this);
        giveStarterPacks();
        equipBestPack();
    };
})();
