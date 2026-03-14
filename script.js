
// ─── Tile Data ───────────────────────────────────────────────────────────────

const TILE_SETS = {
  man: ['🀇', '🀈', '🀉', '🀊', '🀋', '🀌', '🀍', '🀎', '🀏'],
  pin: ['🀙', '🀚', '🀛', '🀜', '🀝', '🀞', '🀟', '🀠', '🀡'],
  sou: ['🀐', '🀑', '🀒', '🀓', '🀔', '🀕', '🀖', '🀗', '🀘'],
  winds: ['🀀', '🀁', '🀂', '🀃'],
  dragons: ['🀄', '🀅', '🀆'],
  bonus: ['🀢', '🀣', '🀤', '🀥', '🀦', '🀧', '🀨', '🀩']
};

const TILE_NAMES = {
  man: ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m'],
  pin: ['1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p'],
  sou: ['1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s'],
  winds: ['East', 'South', 'West', 'North'],
  dragons: ['Zhong', 'Fa', 'Bai'],
  bonus: ['Mei', 'Lan', 'Zhu', 'Ju', 'Spring', 'Summer', 'Autumn', 'Winter']
};


// Track how many of each tile are in hand (max 4 per tile, except bonus=1)
const tileCounts = {};
const MAX_HAND = 14;
let hand = [];        // the remaining hidden core tiles
let bonusHand = [];   // bonus/flower tiles
let openSets = [];    // { tiles, type:'peng'|'gang' } — played open (above hand row)
let hiddenSets = [];  // { tiles, type:'peng'|'gang' } — played hidden (right of hand)
let pairSets = [];
let combineSets = [];


// How many slots the hidden hand should show:
// Each open OR hidden peng/gang removes 3 slots (gang draws a replacement so net is still -3)

function hiddenHandSize() {                                         // RETURNS 2 when all sets
  const setCount = openSets.length + hiddenSets.length;             // number of sets, e.g. 4 sets
  return Math.max(0, MAX_HAND - setCount * 3);                      // 14 - 4 sets x 3 = 2
}

function getTileKey(group, idx) { return `${group}_${idx}`; }       // RETURNS man_1

// ─── Build Picker ─────────────────────────────────────────────────────────────
function buildPicker() {
  for (const [group, tiles] of Object.entries(TILE_SETS)) {               // [man, '🀇'], [man, '🀈']
    const container = document.getElementById(`grp-${group}`);
    container.innerHTML = '';
    tiles.forEach((emoji, i) => {                                         // (emoji, i) -> ('🀈', 0)
      const key = getTileKey(group, i);                                   // key -> pin_0
      tileCounts[key] = 0;                                                // tileCounts["pin_0"] = 0, making sure every tile starts with 0 count because not picked yet
      const div = document.createElement('div');                          
      div.className = 'pick-tile';                                        
      div.id = `pt-${key}`;
      div.innerHTML = `${emoji}`;                                         // puts the sign into the div
      div.onclick = () => addTile(group, i, emoji, TILE_NAMES[group][i]); // addTile('pin', 8, '🀈', '9p')     FOR ADDING AND RENDERING THE HAND AND UPDATING THE PICKER
      container.appendChild(div);                                         // puts the div into container
    });
  }
}

// ─── Hand Management ──────────────────────────────────────────────────────────
function addTile(group, idx, emoji, name) {                                         // addTile('pin', 8, '🀈', '9p')
  const key = getTileKey(group, idx);                                               // key -> 'pin_8'

  // ── Bonus tiles go to their own separate row ──
  if (group === 'bonus') {
    if (tileCounts[key] >= 1) return;                                               // each bonus tile is unique therefore just skips when there is already 1 or more. 
    tileCounts[key]++;                                                              // tileCounts['bonus_0'] += 1, adding 1 to the count since we clicked 
    bonusHand.push({ emoji, name, group, key });                                    // bonusHand.push({'🀢', "mei", "bonus", "bonus_0"})
    renderBonusHand();                                                              
    updatePickerState();
    evaluateHand();
    return;
  }

  if (hand.length >= hiddenHandSize()) return;                // Core hidden hand size >= 2 (when there are already 4 sets), then return
  const maxCount = 4;
  if (tileCounts[key] >= maxCount) return;                    // tileCounts["pin_3"] = 4  then skip

  tileCounts[key]++;                                          
  hand.push({ emoji, name, group, key });                     // hand[{'🀈', '2m', 'man', 'man_1'}, {}, {}]
  markHandDirty();                    // This is called whenever there are CHANGES TO THE HAND, WINNING TILE, CALCULATE
  renderHand();                       
  renderSuggestions();
  updatePickerState();                // COUNTER, MAKE PICKER VALID AND INVALID
  evaluateHand();                     // UPDATE WIN BUTTON
}

function removeTile(handIdx) {        // called in renderHand() when clicked on the hand.
  const tile = hand[handIdx];         // tile = hand[0]
  tileCounts[tile.key]--;             // tileCounts[hand[0].key]        .key = "man_5"
  hand.splice(handIdx, 1);            // Removes one specific item.     hand.splice(start, replace, add)     hand.splice(at index 0, replace 1 item, with nothing)
  markHandDirty();
  renderHand();
  renderSuggestions();
  updatePickerState();
  evaluateHand();
}

function removeBonusTile(idx) {     // REMOVES THE BONUS TILE BASED ON ITS INDEX IN BONUS HAND
  const tile = bonusHand[idx];      
  tileCounts[tile.key]--;           // tileCounts["bonus_3"]      bonus_3 is the JU tile
  bonusHand.splice(idx, 1);         // takes out that specific bonus tile in the bonusHand
  renderBonusHand();
  updatePickerState();
  evaluateHand();
}

function renderBonusHand() {
  const area = document.getElementById('bonusHandArea');
  area.innerHTML = '';

  if (bonusHand.length === 0) {
    const msg = document.createElement('span');
    msg.className = 'bonus-empty-msg';
    msg.id = 'bonusEmptyMsg';
    msg.textContent = 'No bonus tiles added';
    area.appendChild(msg);
    return;
  }

  bonusHand.forEach((tile, i) => {                        // THERE ARE BONUS TILES THEN LOOP THROUGH THE BONUS HAND
    const div = document.createElement('div');
    div.className = 'bonus-tile tile-animate';
    div.textContent = tile.emoji;                         // tile.emoji -> '🀢'
    div.title = `Click to remove ${tile.name}`;           // tile.name -> "mei"
    const idx = i;                                        // this is so that in onclick it doesnt use the final index
    div.onclick = () => removeBonusTile(idx);             // removeBonusTile(index) CALLED WHEN CLICKED, 
    area.appendChild(div);                                // add every bonus tile div into the area element
  });
}

// ─── Peng / Gang Detection & Sets ────────────────────────────────────────────

function getHandCounts() {
  const counts = {};
  hand.forEach(t => { counts[t.key] = (counts[t.key] || 0) + 1; });             // hand = [{'🀈', '2m', 'man', 'man_1'}, {}, {}....],     t.key -> man_1         if count[man_1] exists + 1, or use 0 + 1
  return counts;                                                                // list of tiles and count its duplicates {"man_1": 3, "man_4": 1, "man_5": 1, "man_6": 1} 
}

function alreadyDeclaredIdenticalKeys() {                                            // returns a set of tile that have already confirmed as peng or gang, avoid showing duplicate suggetions for second/third/fourth tile.
  return new Set([...openSets, ...hiddenSets]
    .filter(s => s.type === "peng" || s.type === "gang")
    .map(s => s.tiles[0].key));    // spread the confirmed sets into an array. s.tiles[0].key. One set first tile. e.g. ['🀞', '🀗']. And turn that into a set {'🀞', '🀗'}
}

function renderSuggestions() {
  const area = document.getElementById('pengArea');                         
  area.innerHTML = '';

  const counts = getHandCounts();                                                   // list of unique tiles in the hand with its counts e.g. {"man_1": 3, "man_4": 1, "man_5": 1, "man_6": 1} 
  const declaredIdentical = alreadyDeclaredIdenticalKeys();                                           // list of first tile of the PENG and GANG sets, {'🀞', '🀗'} already confirmed

  // ── PENG / GANG suggestions ──
  Object.entries(counts).forEach(([key, count]) => {                                    // e.g. {"man_1": 3, "man_4": 1, "man_5": 1, "man_6": 1}, 
    if (declaredIdentical.has(key)) return;                                                      // is the confirmed list {'🀞', '🀗'} has the key in the counts array. Then leave
    if (count < 3) return;                                                              // if the count of a key in the counts array is less than 3 then leave. Because it is not yet a PENG
  
    // ALREADY FILTERED - JUST PENGS OR GANGS
    const tile = hand.filter(t => t.key === key)[0];                                // tile = first tile in filtered identical tiles array. IT IS A PENG or GANG: FINDING ALL THE TILES USING THE CURRENT KEY (that has three alike) IN THE HAND, returns the filtered hand which has 3 or 4 identical and take the first tile, it could be any tile
    const hasGang = count >= 4;                                                     // GANG is 4 counts

    makeSuggestionRow(area, [tile, tile, tile], '碰', 'open',
      `3× ${tile.name} · Play open`,
      () => confirmSet(key, 3, 'peng', 'open'));

    makeSuggestionRow(area, [tile, tile, tile], '暗碰', 'hidden',
      `3× ${tile.name} · Keep concealed`,
      () => confirmSet(key, 3, 'peng', 'hidden'));

    if (hasGang) {
      makeSuggestionRow(area, [tile, tile, tile, tile], '杠', 'open',                   // makeSuggestionRow(container, tiles, badgeText, visibility, labelText, onClickFn)
        `4× ${tile.name} · Play open`,
        () => confirmSet(key, 4, 'gang', 'open'));

      makeSuggestionRow(area, [tile, tile, tile, tile], '暗杠', 'hidden',
        `4× ${tile.name} · Keep concealed`,
        () => confirmSet(key, 4, 'gang', 'hidden'));
    }
  });

  // ── CHOW suggestions — 3 consecutive numbered tiles, same suit ──
  const suitGroups = ['man', 'pin', 'sou'];


  // const declaredChowKeys = new Set(                                 // [...openSets, ...hiddenSets].filter(s => s.type === "chow") filters and find all the set with that name 
  //   [...openSets, ...hiddenSets]
  //     .filter(s => s.type === 'chow')                               // filter -> array of all sets of chow    map -> each set, all tiles' keys in a set joins together with a comma
  //     .map(s => s.tiles.map(t => t.key).join(','))                  // m_4,m_5,m_6
  // );

  const declaredChowKeys = {};

  suitGroups.forEach(group => {
    // gather all tiles of this suit in hand, by number
    const suitTiles = hand.filter(t => t.group === group);      // suitGroups => ['man', 'pin', 'sou']      hand -> remaining core hidden hand.   one iteration only tiles of one group
    // build a map: number → array of tile objects
    const byNum = {};                                           
    suitTiles.forEach(t => {                                    // [m_1, m_1, m_4, m_5, m_6, m_8]
      const n = parseInt(t.name);                               // n-> 1   n->4   n->5  ....
      if (!byNum[n]) byNum[n] = [];                             // if byNum[1] doesnt exist     -> byNum[1] -> []       JUST FOR CREATING THE INDEX
      byNum[n].push(t);                                         // byNum[1] -> [m_1 object , m_1 object]          or {1: [tile, tile], 4:[tile], .....}
    });                                                         // THIS LOGIC IS SO THAT WE ONLY TAKE THE FIRST ONE OF DUPLICATES.

    // find all possible chows
    for (let n = 1; n <= 7; n++) {
      if (byNum[n] && byNum[n + 1] && byNum[n + 2]) {             // if x, x+1, x+2 exist
        const t1 = byNum[n][0];
        const t2 = byNum[n + 1][0];
        const t3 = byNum[n + 2][0];
        const chowKey = [t1.key, t2.key, t3.key].join(',');       // joins their names -> "m_4,m_5,m_6"
        // if (declaredChowKeys.has(chowKey)) continue;              

        const trio = [t1, t2, t3];                                // t1 -> tileObject, t2 -> tileObject, t3 -> tileObject

        makeSuggestionRow(area, trio, '上', 'open',
          `${t1.name}-${t2.name}-${t3.name} · Play open`,
          () => confirmChow(trio, 'open'));

        makeSuggestionRow(area, trio, '暗上', 'hidden',
          `${t1.name}-${t2.name}-${t3.name} · Keep concealed`,
          () => confirmChow(trio, 'hidden'));
      }
    }
  });
}

function makeSuggestionRow(container, tiles, badgeText, visibility, labelText, onClickFn) {
  const isHidden = visibility === 'hidden';
  const isGang = tiles.length === 4;
  const isChow = badgeText.includes('CHOW');                  // returns true if the array contains this element or A STRING CONTAINS THIS SUBSTRING

  const wrap = document.createElement('div');
  wrap.className = `peng-suggestion ${isHidden ? 'suggestion-hidden' : ''} ${isChow ? 'suggestion-chow' : ''}`;       // CLASSNAME ISCHOW IS NOW FALSE BECAUSE IT IS CHINESE

  const preview = document.createElement('div');
  preview.className = 'peng-tiles-preview';

  tiles.forEach((tile, i) => {                        // tiles-> [t1, t2, t3]
    const mini = document.createElement('div');       
    mini.className = 'peng-tile-mini';
    // Hidden gang: ONLY first tile is face-down
    if (isHidden && isGang && i <= 2) {             // isGang FILTERS FIRST THREE TILES OF A GANG
      mini.textContent = '🀫';                       
      mini.style.opacity = '0.45';
    } else {
      mini.textContent = tile.emoji;
    }
    preview.appendChild(mini);
  });

  const label = document.createElement('div');
  label.className = 'peng-label-text';
  label.textContent = labelText;                    // name of the set based on the tiles

  const badge = document.createElement('div');
  badge.className = `peng-badge ${isHidden ? 'badge-hidden' : ''} ${isChow ? 'badge-chow' : ''}`;
  badge.textContent = badgeText;

  wrap.appendChild(preview);
  wrap.appendChild(label);
  wrap.appendChild(badge);                          // preview, label, badge --->>> emoji, 3 x 4s Play open, 碰
  wrap.onclick = onClickFn;
  container.appendChild(wrap);                      // container -> is the area with id-> pengArea
}


function generateSetTags(tiles, type) {             // (tiles, type)->      ([{tile2}, {tile5}, {tile9}], type)         hand -> [{'🀈', '2m', 'man', 'man_1'}, {}, {}]     emoji,name,group,key
  const tags = new Set();

  const nums = tiles.map(t => parseInt(t.name)).filter(n => !isNaN(n)).join('');   // peng->[3,3,3] gang->5555, chow->234 
  const group = tiles[0].group;

  tags.add(type);     // "peng" "gang" "chow" "pair"
  tags.add(nums);     // "333" "5555" "567"
  tags.add(group);    // "man" "pin" "sou" "dragons" "winds"
  return tags;
}



function confirmSet(key, tileCount, type, visibility) {                                             // confirmSet(key, 4, 'gang', 'open')
  const indices = [];
  hand.forEach((t, i) => { if (t.key === key && indices.length < tileCount) indices.push(i); });    // hand -> [{ emoji, name, group, key }, {}, {}]  IF t.key AND length < 3 OR 4. Push the index    i = [2, 5, 9] in the hand
  if (indices.length < tileCount) return;                                                           // skips to next iteration, NOT DONE WITH GRABING THE PENG OR GANG

  const setTiles = indices.map(i => hand[i]);                                                       // ALL INDICES FOR THE GANG OR PENG IN THE HAND, KEEP IT IN setTiles before it gets deleted in the hand
  for (let i = indices.length - 1; i >= 0; i--) hand.splice(indices[i], 1);                         // length = 3, i = 2, hand deletes index of the third index of indices -> 9. Deletes hand[9] and then 5 and 2 

  const setObj = { tiles: setTiles, type, setTags: generateSetTags(setTiles, type)};                // setTiles->[{tile2}, {tile5}, {tile9}] (ALL SAME TILE)     setObj-> {tiles: [{tile2, "peng"}, {tile5, "peng"}, {tile9, "peng"}]}     
  if (visibility === 'open') openSets.push(setObj);       // if clicked and chose OPEN PENG, PUSH THE setObj to openSets 
  else hiddenSets.push(setObj);                           // HIDDEN, push to hiddenSets

  markHandDirty();
  renderPlayedRow();
  renderHand();
  renderSuggestions();
  updatePickerState();
  evaluateHand();
}

function confirmChow(trio, visibility) {                // trio = [t1, t2, t3];
  trio.forEach(target => {                              
    const idx = hand.findIndex(t => t === target);      // returns the first INDEX number that satisfy the condition, where t from trio tiles ==== hands tile.
    if (idx !== -1) hand.splice(idx, 1);                // -1 -> not found,     IF FOUND THEN DELETE index in hand
  });

  const setObj = { tiles: trio, type: 'chow', setTags: generateSetTags(trio, "chow") };         // {tiles: [{'🀢', "mei", "bonus", "bonus_0"}, t2, t3], type: "chow"}
  if (visibility === 'open') openSets.push(setObj);     // push to openSets
  else hiddenSets.push(setObj);                         // push to hiddenSets

  markHandDirty();          
  renderPlayedRow();
  renderHand();
  renderSuggestions();
  updatePickerState();
  evaluateHand();
}

function removeOpenSet(idx) {
  const set = openSets[idx];
  set.tiles.forEach(tile => {
    tileCounts[tile.key] = (tileCounts[tile.key] || 0) + 1;
    hand.push(tile);
  });
  openSets.splice(idx, 1);

  markHandDirty();
  renderPlayedRow();
  renderHand();
  renderSuggestions();
  updatePickerState();
  evaluateHand();
}

function removeHiddenSet(idx) {
  const set = hiddenSets[idx];
  set.tiles.forEach(tile => {
    tileCounts[tile.key] = (tileCounts[tile.key] || 0) + 1;
    hand.push(tile);
  });
  hiddenSets.splice(idx, 1);

  markHandDirty();
  renderHand();
  renderSuggestions();
  updatePickerState();
  evaluateHand();
}

function renderPlayedRow() {
  const wrap = document.getElementById('playedRowWrap');
  const row = document.getElementById('playedRow');
  row.innerHTML = '';

  if (openSets.length === 0) {
    wrap.classList.remove('visible');
    return;
  }

  wrap.classList.add('visible');

  openSets.forEach((set, si) => {
    const setDiv = document.createElement('div');
    setDiv.className = 'played-set played-set-removable';
    setDiv.title = `Click to undo this ${set.type.toUpperCase()} and return tiles to hand`;

    const tilesRow = document.createElement('div');
    tilesRow.className = 'played-set-tiles';

    set.tiles.forEach((tile, ti) => {
      const div = document.createElement('div');
      div.className = 'played-tile';
      // Highlight winning tile if it came from this open set
      if (winningTile &&
        winningTile.sectionSource === 'open' &&
        winningTile.setIndex === si &&
        winningTile.tileIndex === ti) {
        div.classList.add('played-tile-winning');
      }
      div.textContent = tile.emoji;
      div.title = tile.name;
      tilesRow.appendChild(div);
    });

    const lbl = document.createElement('div');
    lbl.className = 'played-set-label';
    lbl.textContent = set.type.toUpperCase();

    const removHint = document.createElement('div');
    removHint.className = 'set-remove-hint';
    removHint.textContent = '✕ undo';

    const idx = si;
    setDiv.onclick = () => removeOpenSet(idx);

    setDiv.appendChild(tilesRow);
    setDiv.appendChild(lbl);
    setDiv.appendChild(removHint);
    row.appendChild(setDiv);
  });
}

function deleteAll() {
  hand = [];
  bonusHand = [];
  openSets = [];
  hiddenSets = [];
  Object.keys(tileCounts).forEach(k => tileCounts[k] = 0);
  markHandDirty();
  renderPlayedRow();
  renderHand();
  renderBonusHand();
  renderSuggestions();
  updatePickerState();
}

function renderHand() {
  const area = document.getElementById('handArea');
  area.innerHTML = '';

  const slots = hiddenHandSize();                             // only the slots that arent in sets. It is for removeTile. Sets needed another click before, another logic.

  // ── Main hidden hand tiles ──
  const handWrap = document.createElement('div');
  handWrap.className = 'hand-tiles-main';

  for (let i = 0; i < slots; i++) {
    const div = document.createElement('div');
    if (i < hand.length) {
      div.className = 'hand-tile filled tile-animate';
      // Highlight winning tile — only if it came from the hidden hand
      if (winningTile &&
        (winningTile.sectionSource === 'hand-group' || winningTile.sectionSource === 'hand-raw') &&
        winningTile.tile === hand[i]) {
        div.classList.add('winning-tile');
      }
      div.textContent = hand[i].emoji;
      div.title = `Click to remove ${hand[i].name}`;
      const idx = i;
      div.onclick = () => removeTile(idx);
    } else {
      div.className = 'hand-tile empty-slot';
      div.textContent = '·';
    }
    handWrap.appendChild(div);
  }

  area.appendChild(handWrap);

  // ── Hidden sets rail (right side) ──
  if (hiddenSets.length > 0) {
    const rail = document.createElement('div');
    rail.className = 'hidden-sets-rail';

    hiddenSets.forEach((set, si) => {
      const setDiv = document.createElement('div');
      setDiv.className = 'hidden-set hidden-set-removable';
      setDiv.title = `Click to undo this ${set.type === 'gang' ? 'AN GANG' : set.type === 'chow' ? 'AN CHOW' : 'AN PENG'} and return tiles to hand`;

      const tilesRow = document.createElement('div');
      tilesRow.className = 'hidden-set-tiles';

      set.tiles.forEach((tile, ti) => {
        const div = document.createElement('div');
        div.className = 'hidden-set-tile';
        if (set.type === 'gang' && ti <= 2) {
          div.textContent = '🀫';
          div.style.opacity = '0.45';
        } else {
          div.textContent = tile.emoji;
        }
        // Highlight winning tile if it came from this specific hidden set
        if (winningTile &&
          winningTile.sectionSource === 'hidden' &&
          winningTile.setIndex === si &&
          winningTile.tileIndex === ti) {
          div.classList.add('hidden-tile-winning');
        }
        tilesRow.appendChild(div);
      });

      const lbl = document.createElement('div');
      lbl.className = 'hidden-set-label';
      lbl.textContent = set.type === 'gang' ? 'AN GANG' : set.type === 'chow' ? 'AN CHOW' : 'AN PENG';

      const removHint = document.createElement('div');
      removHint.className = 'set-remove-hint';
      removHint.textContent = '✕ undo';

      const idx = si;
      setDiv.onclick = () => removeHiddenSet(idx);

      setDiv.appendChild(tilesRow);
      setDiv.appendChild(lbl);
      setDiv.appendChild(removHint);
      rail.appendChild(setDiv);
    });

    area.appendChild(rail);
  }
}

function updatePickerState() {
  for (const [group, tiles] of Object.entries(TILE_SETS)) {
    tiles.forEach((_, i) => {
      const key = getTileKey(group, i);
      const el = document.getElementById(`pt-${key}`);
      const maxCount = group === 'bonus' ? 1 : 4;
      const isFull = group === 'bonus'
        ? tileCounts[key] >= maxCount
        : hand.length >= hiddenHandSize() || tileCounts[key] >= maxCount;
      el.classList.toggle('disabled', isFull);
    });
  }
}

// ─── Hand Evaluation (International Mahjong / MCR scoring) ───────────────────
const HANDS = [
  { name: '大四喜 (Big Four Winds)', pts: 88, check: h => checkDaSiXi(h)},                // 东南西北刻杠         // 不计三风刻、圈风刻、门风刻、碰碰和
  { name: '大三元 (Big Three Dragon', pts: 88, check: h => checkDaSanYuan(h)},            // 中发白刻杠           // 不计双箭刻、箭刻
  { name: '绿一色 (All Green)', pts: 88, check: h => checkLvYiSe(h)},                     // 条(23468)发          // 不计混一色           // STILL NEED LOGIC FOR 7 PAIRS
  { name: '九莲宝灯 (Nine Gates)', pts: 88, check: h => checkJiuLianBaoDeng(h)},          // 同色1112345678999    // 不计清一色、门前清、不求人
  { name: '四杠/十八罗汉 (Four Kongs)', pts: 88, check: h => checkSiGang(h)},             // 四缸                 // 不计碰碰和、单钓
  { name: '连七对 (Seven Shifted Pairs', pts: 88, check: h => checkLianQiDui(h)},          // 同色7对 连着        // 不计清一色、七对、平和
  { name: '十三幺 (Thirteen Orphans)', pts: 88, check: h => checkShiSanYao(h)},           // 三色19+东南西北中发白 // 不计五门齐、门前清、不求人、单钓
  // { name: 'Big Four Winds', pts: 88, check: h => checkBigFourWinds(h) },
  // { name: 'Big Three Dragons', pts: 88, check: h => checkBigThreeDragons(h) },
  // { name: 'All Green', pts: 88, check: h => checkAllGreen(h) },
  // { name: 'Nine Gates', pts: 88, check: h => checkNineGates(h) },
  // { name: 'Four Kongs', pts: 88, check: h => false },          
  // { name: 'Seven Shifted Pairs', pts: 88, check: h => checkSevenShiftedPairs(h) },
  // { name: 'Thirteen Orphans', pts: 88, check: h => checkThirteenOrphans(h) },
  { name: 'All Terminals', pts: 64, check: h => checkAllTerminals(h) },
  { name: 'Little Four Winds', pts: 64, check: h => checkLittleFourWinds(h) },
  { name: 'Little Three Dragons', pts: 64, check: h => checkLittleThreeDragons(h) },
  { name: 'All Honors', pts: 64, check: h => checkAllHonors(h) },
  { name: 'Four Concealed Pungs', pts: 64, check: h => checkFourConcealedPungs(h) },
  { name: 'Pure Terminal Chows', pts: 64, check: h => false },
  { name: 'Quadruple Chow', pts: 48, check: h => false },
  { name: 'Four Pure Shifted Pungs', pts: 48, check: h => false },
  { name: 'Four Shifted Chows', pts: 32, check: h => false },
  { name: 'Three Kongs', pts: 32, check: h => false },
  { name: 'All Terminals and Honors', pts: 32, check: h => checkAllTerminalsAndHonors(h) },
  { name: 'Seven Pairs', pts: 24, check: h => checkSevenPairs(h) },
  { name: 'Greater Honors and Knitted Tiles', pts: 24, check: h => false },
  { name: 'All Even Pungs', pts: 24, check: h => false },
  { name: 'Full Flush', pts: 24, check: h => checkFullFlush(h) },
  { name: 'Pure Triple Chow', pts: 24, check: h => false },
  { name: 'Pure Shifted Pungs', pts: 24, check: h => false },
  { name: 'Upper Tiles', pts: 24, check: h => checkUpperTiles(h) },
  { name: 'Middle Tiles', pts: 24, check: h => checkMiddleTiles(h) },
  { name: 'Lower Tiles', pts: 24, check: h => checkLowerTiles(h) },
  { name: 'Pure Straight', pts: 16, check: h => checkPureStraight(h) },
  { name: 'Three-Suited Terminal Chows', pts: 16, check: h => false },
  { name: 'Pure Shifted Chows', pts: 16, check: h => false },
  { name: 'All Five', pts: 16, check: h => false },
  { name: 'Triple Pung', pts: 16, check: h => checkTriplePung(h) },
  { name: 'Three Concealed Pungs', pts: 16, check: h => checkThreeConcealedPungs(h) },
  { name: 'Lesser Honors and Knitted Tiles', pts: 12, check: h => false },
  { name: 'Knitted Straight', pts: 12, check: h => false },
  { name: 'Upper Four', pts: 12, check: h => false },
  { name: 'Lower Four', pts: 12, check: h => false },
  { name: 'Big Three Winds', pts: 12, check: h => checkBigThreeWinds(h) },
  { name: 'Mixed Straight', pts: 8, check: h => checkMixedStraight(h) },
  { name: 'Reversible Tiles', pts: 8, check: h => false },
  { name: 'Mixed Triple Chow', pts: 8, check: h => false },
  { name: 'Mixed Shifted Pungs', pts: 8, check: h => false },
  { name: 'Chicken Hand', pts: 8, check: h => false },
  { name: 'Last Tile Draw', pts: 8, check: h => false },
  { name: 'Last Tile Claim', pts: 8, check: h => false },
  { name: 'Out with Replacement Tile', pts: 8, check: h => false },
  { name: 'Robbing the Kong', pts: 8, check: h => false },
  { name: 'Two Dragon Pungs', pts: 6, check: h => checkTwoDragonPungs(h) },
  { name: 'Mismatched Suit', pts: 6, check: h => false },
  { name: 'All Pung', pts: 6, check: h => checkAllPung(h) },
  { name: 'Half Flush', pts: 6, check: h => checkHalfFlush(h) },
  { name: 'Shifted Chows', pts: 4, check: h => false },
  { name: 'All Simple', pts: 4, check: h => checkAllSimple(h) },
  { name: 'Two Concealed Pungs', pts: 2, check: h => false },
  { name: 'Concealed Kong', pts: 2, check: h => false },
  { name: 'All Chows', pts: 2, check: h => checkAllChows(h) },
  { name: 'Tile Hog', pts: 2, check: h => false },
  { name: 'Double Pung', pts: 2, check: h => false },
  { name: 'Two Concealed Pungs', pts: 2, check: h => false },
  { name: 'Concealed Hand', pts: 2, check: h => false },
  { name: 'All Simples', pts: 2, check: h => checkAllSimple(h) },
  { name: 'Pure Double Chow', pts: 1, check: h => false },
  { name: 'Mixed Double Chow', pts: 1, check: h => false },
  { name: 'Short Straight', pts: 1, check: h => false },
  { name: 'Two-Sided Wait', pts: 1, check: h => false },
  { name: 'Pung of Terminals', pts: 1, check: h => false },
  { name: 'Melded Kong', pts: 1, check: h => false },
  { name: 'One Voided Suit', pts: 1, check: h => checkOneVoidedSuit(h) },
  { name: 'No Honors', pts: 1, check: h => checkNoHonors(h) },
  { name: 'Edge Wait', pts: 1, check: h => false },
  { name: 'Closed Wait', pts: 1, check: h => false },
  { name: 'Single Wait', pts: 1, check: h => false },
  { name: 'Self-Drawn', pts: 1, check: h => false },
  { name: 'Flower Tile', pts: 1, check: h => false },
];

// Helpers
function getTileNums(hand, group) {
  return hand.filter(t => t.group === group).map(t => parseInt(t.name)).filter(n => !isNaN(n));
}
function getGroupCounts(hand) {
  const gc = {};
  hand.forEach(t => { gc[t.group] = (gc[t.group] || 0) + 1; });
  return gc;
}
function getNonBonus(hand) { return hand.filter(t => t.group !== 'bonus'); }

function countOccurrences(arr, val) { return arr.filter(x => x === val).length; }

function isOnePair(pSet) { return pSet.length == 1; }


function checkDaSiXi(h) {
  // let totalSets = [...openSets, ...hiddenSets];
  let pengGangCounter = 0;
  let windsCounter = 0;
  combineSets.forEach(set => { 
    const hasPeng = set.setTags.has("peng");
    const hasGang = set.setTags.has("gang");
    const hasWind = set.setTags.has("winds");
    if (hasWind) windsCounter++;
    if (hasPeng) pengGangCounter++;
    else if (hasGang) pengGangCounter++;
  } );
  return (pengGangCounter == 4 && windsCounter == 4 && isOnePair(pairSets))
}

function checkDaSanYuan(h) {
  // let totalSets = [...openSets, ...hiddenSets];
  let windsPengGangCounter = 0;
  combineSets.forEach(set => {
    const hasWindPengGang = set.setTags.has("dragons") && (set.setTags.has('peng') || set.setTags.has('gang'));
    if (hasWindPengGang) windsPengGangCounter++;
  })
  return (windsPengGangCounter == 3);
}

function checkLvYiSe(h) {
  const greenEmojis = ['🀑', '🀒', '🀓', '🀕', '🀗', '🀅'];

  return h.every(t => greenEmojis.includes(t.emoji));
}

function checkJiuLianBaoDeng(h) {
  const validGroups = ['man', 'pin', 'sou'];
  if (!validGroups.includes(h[0].group)) return false;
  if (openSets.length != 0 || hiddenSets != 0) return false;
  const sameGroup = h.every(tile => tile.group == h[0].group)
  if (!sameGroup) return false;
  const winList = [1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9];
  const numListSameGroup = h.map(tile => parseInt(tile.name));
  const result = winList.every(num => {                 // result (false/true) if the .every function runs successfully or not
    const index = numListSameGroup.indexOf(num);
    if (index > -1) {                           // existing index in hand
      numListSameGroup.splice(index, 1);
      return true;                              // succeed, and loop the second element
    }
  })
  return result;
}

function checkSiGang(h) {
  // const combineSets = [...hiddenSets, ...openSets];
  if (combineSets.every(s => s.setTags.has('gang')) && combineSets.length == 4) {
    return isOnePair(pairSets);
  }
}

function checkLianQiDui(h) {
  // const totalSets = [...hiddenSets, ... openSets];
  if (pairSets.length !== 7 ) return false;
  const groups = pairSets.map(p => p.tiles[0].group);
  const sameGroup = new Set(groups).size === 1;
  if (!sameGroup) return false;
  // check straight 7 numbers
  const nums = pairSets
    .map(p => parseInt(p.tiles[0].name))
    .sort((a, b) => a - b);
  return nums.every((n, index) => index === 0 || n === nums[index - 1] + 1);
}

function checkShiSanYao(hand) {
  const requiredTilesNames = ['1m', '9m', '1p', '9p', '1s', '9s', 'East', 'South', 'West', 'North', 'Zhong', 'Fa', 'Bai'];
  const requiredNameSet = new Set(requiredTilesNames);
  const handArrayNames = hand.map(x => x.name);
  const handNamesSet = new Set(handArrayNames);
  if (requiredTilesNames.every(tileName => hand.some(t => t.name == tileName))) {
    if (requiredNameSet.size === handNamesSet.size) return true
  }
}

function checkSevenPairs(hand) {
  const nb = getNonBonus(hand);
  if (nb.length !== 14) return false;
  const keys = nb.map(t => t.key);
  const unique = [...new Set(keys)];
  if (unique.length !== 7) return false;
  return unique.every(k => countOccurrences(keys, k) === 2);
}


// function checkSevenShiftedPairs(hand) {
//   const nb = getNonBonus(hand);
//   if (nb.length !== 14) return false;
//   const groups = ['man', 'pin', 'sou'];
//   for (const g of groups) {
//     const nums = getTileNums(nb, g).sort((a, b) => a - b);
//     if (nums.length !== 14) continue;
//     const pairs = [];
//     for (let i = 1; i <= 7; i++) pairs.push([i, i + 1]);
//     // simplified: check 7 consecutive pairs
//     const pairNums = [];
//     for (let i = 0; i < nums.length; i += 2) {
//       if (nums[i] !== nums[i + 1]) break;
//       pairNums.push(nums[i]);
//     }
//     if (pairNums.length === 7) {
//       let consecutive = true;
//       for (let i = 1; i < pairNums.length; i++) {
//         if (pairNums[i] !== pairNums[i - 1] + 1) { consecutive = false; break; }
//       }
//       if (consecutive) return true;
//     }
//   }
//   return false;
// }
// function checkThirteenOrphans(hand) {
//   const nb = getNonBonus(hand);
//   if (nb.length !== 14) return false;
//   const required = ['1m', '9m', '1p', '9p', '1s', '9s', 'East', 'South', 'West', 'North', 'Zhong', 'Fa', 'Bai'];
//   const names = nb.map(t => t.name);
//   const uniqueRequired = required.filter(r => names.includes(r));
//   if (uniqueRequired.length !== 13) return false;
//   // one must appear twice
//   return required.some(r => names.filter(n => n === r).length >= 2);
// }
function checkAllHonors(hand) {
  const nb = getNonBonus(hand);
  return nb.every(t => t.group === 'winds' || t.group === 'dragons');
}
function checkAllTerminals(hand) {
  const nb = getNonBonus(hand);
  return nb.every(t => t.name === '1m' || t.name === '9m' || t.name === '1p' || t.name === '9p' || t.name === '1s' || t.name === '9s');
}
function checkAllTerminalsAndHonors(hand) {
  const nb = getNonBonus(hand);
  return nb.every(t => {
    if (t.group === 'winds' || t.group === 'dragons') return true;
    const n = parseInt(t.name); return n === 1 || n === 9;
  });
}
function checkAllSimple(hand) {
  const nb = getNonBonus(hand);
  return nb.every(t => {
    if (t.group === 'winds' || t.group === 'dragons') return false;
    const n = parseInt(t.name); return n >= 2 && n <= 8;
  });
}
function checkNoHonors(hand) {
  return hand.every(t => t.group !== 'winds' && t.group !== 'dragons');
}
function checkFullFlush(hand) {
  const nb = getNonBonus(hand);
  const gs = ['man', 'pin', 'sou'];
  return gs.some(g => nb.every(t => t.group === g));
}
function checkHalfFlush(hand) {
  const nb = getNonBonus(hand);
  const hasHonors = nb.some(t => t.group === 'winds' || t.group === 'dragons');
  if (!hasHonors) return false;
  const numbered = nb.filter(t => t.group !== 'winds' && t.group !== 'dragons');
  if (numbered.length === 0) return false;
  const suits = new Set(numbered.map(t => t.group));
  return suits.size === 1;
}
function checkOneVoidedSuit(hand) {
  const nb = getNonBonus(hand);
  const suitsPresent = new Set(nb.filter(t => t.group === 'man' || t.group === 'pin' || t.group === 'sou').map(t => t.group));
  return suitsPresent.size === 2;
}
// function checkAllGreen(hand) {
//   const nb = getNonBonus(hand);
//   const greenEmojis = ['🀑', '🀒', '🀓', '🀕', '🀗', '🀅'];
//   return nb.every(t => greenEmojis.includes(t.emoji));
// }

function checkAllPung(hand) {
  const nb = getNonBonus(hand);
  if (nb.length !== 14) return false;
  const keys = nb.map(t => t.key);
  const unique = [...new Set(keys)];
  // need 4 triplets + 1 pair
  const pairCandidates = unique.filter(k => countOccurrences(keys, k) === 2);
  const trioKeys = unique.filter(k => countOccurrences(keys, k) === 3);
  const quadKeys = unique.filter(k => countOccurrences(keys, k) === 4);
  return pairCandidates.length === 1 && (trioKeys.length + quadKeys.length * 1) >= 4;
}
function checkFourConcealedPungs(hand) {
  // simplified: check if 4 triplets/quads + 1 pair
  return checkAllPung(hand); // concealed context not tracked, use as proxy
}
function checkThreeConcealedPungs(hand) {
  const nb = getNonBonus(hand);
  const keys = nb.map(t => t.key);
  const unique = [...new Set(keys)];
  const pungs = unique.filter(k => countOccurrences(keys, k) >= 3);
  return pungs.length >= 3;
}
function checkBigThreeWinds(hand) {
  const winds = hand.filter(t => t.group === 'winds');
  const windCounts = {};
  winds.forEach(t => { windCounts[t.name] = (windCounts[t.name] || 0) + 1; });
  return Object.values(windCounts).filter(c => c >= 3).length >= 3;
}
function checkLittleFourWinds(hand) {
  const winds = hand.filter(t => t.group === 'winds');
  const windCounts = {};
  winds.forEach(t => { windCounts[t.name] = (windCounts[t.name] || 0) + 1; });
  const pungWinds = Object.values(windCounts).filter(c => c >= 3).length;
  const pairWinds = Object.values(windCounts).filter(c => c === 2).length;
  return pungWinds === 3 && pairWinds >= 1;
}
// function checkBigFourWinds(hand) {
//   const winds = hand.filter(t => t.group === 'winds');
//   const windCounts = {};
//   winds.forEach(t => { windCounts[t.name] = (windCounts[t.name] || 0) + 1; });
//   return Object.values(windCounts).filter(c => c >= 3).length === 4;
// }
function checkLittleThreeDragons(hand) {
  const dragons = hand.filter(t => t.group === 'dragons');
  const dc = {};
  dragons.forEach(t => { dc[t.name] = (dc[t.name] || 0) + 1; });
  const pungs = Object.values(dc).filter(c => c >= 3).length;
  const pairs = Object.values(dc).filter(c => c === 2).length;
  return pungs === 2 && pairs === 1;
}
// function checkBigThreeDragons(hand) {
//   const dragons = hand.filter(t => t.group === 'dragons');
//   const dc = {};
//   dragons.forEach(t => { dc[t.name] = (dc[t.name] || 0) + 1; });
//   return Object.values(dc).filter(c => c >= 3).length === 3;
// }
function checkTwoDragonPungs(hand) {
  const dragons = hand.filter(t => t.group === 'dragons');
  const dc = {};
  dragons.forEach(t => { dc[t.name] = (dc[t.name] || 0) + 1; });
  return Object.values(dc).filter(c => c >= 3).length >= 2;
}
function checkNineGates(hand) {
  const nb = getNonBonus(hand);
  if (nb.length !== 14) return false;
  const gs = ['man', 'pin', 'sou'];
  for (const g of gs) {
    const tiles = nb.filter(t => t.group === g);
    if (tiles.length !== 14) continue;
    const nums = tiles.map(t => parseInt(t.name)).sort((a, b) => a - b);
    const base = [1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9];
    const extra = nums.filter((n, i) => {
      const b2 = [...base]; let found = false;
      for (let j = 0; j < b2.length; j++) { if (b2[j] === n && !found) { b2.splice(j, 1); found = true; break; } }
      return !found;
    });
    if (extra.length === 1 && extra[0] >= 1 && extra[0] <= 9) return true;
  }
  return false;
}
function checkPureStraight(hand) {
  const nb = getNonBonus(hand);
  const gs = ['man', 'pin', 'sou'];
  for (const g of gs) {
    const nums = nb.filter(t => t.group === g).map(t => parseInt(t.name)).sort((a, b) => a - b);
    if ([1, 2, 3, 4, 5, 6, 7, 8, 9].every(n => nums.includes(n))) return true;
  }
  return false;
}
function checkMixedStraight(hand) {
  const nb = getNonBonus(hand);
  const man = nb.filter(t => t.group === 'man').map(t => parseInt(t.name));
  const pin = nb.filter(t => t.group === 'pin').map(t => parseInt(t.name));
  const sou = nb.filter(t => t.group === 'sou').map(t => parseInt(t.name));
  const sets = [man, pin, sou];
  const combos = [[0, 1, 2]];
  for (const [a, b, c] of combos) {
    const groups = [sets[a], sets[b], sets[c]];
    const seqs = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
    let ok = seqs.every((seq, i) => seq.every(n => groups[i].includes(n)));
    if (ok) return true;
  }
  return false;
}
function checkAllChows(hand) {
  const nb = getNonBonus(hand);
  if (nb.length !== 14) return false;
  const honors = nb.filter(t => t.group === 'winds' || t.group === 'dragons');
  return honors.length === 0 && checkAllSimple(hand);
}
function checkTriplePung(hand) {
  const nb = getNonBonus(hand);
  const gs = ['man', 'pin', 'sou'];
  const numGroups = {};
  gs.forEach(g => {
    nb.filter(t => t.group === g).forEach(t => {
      const n = parseInt(t.name); if (!isNaN(n)) {
        if (!numGroups[n]) numGroups[n] = {};
        numGroups[n][g] = (numGroups[n][g] || 0) + 1;
      }
    });
  });
  return Object.values(numGroups).some(gc => gs.every(g => (gc[g] || 0) >= 3));
}
function checkUpperTiles(hand) {
  const nb = getNonBonus(hand);
  return nb.every(t => { const n = parseInt(t.name); return n >= 7 && n <= 9; });
}
function checkMiddleTiles(hand) {
  const nb = getNonBonus(hand);
  return nb.every(t => { const n = parseInt(t.name); return n >= 4 && n <= 6; });
}
function checkLowerTiles(hand) {
  const nb = getNonBonus(hand);
  return nb.every(t => { const n = parseInt(t.name); return n >= 1 && n <= 3; });
}

// ─── Winning Tile & Calculate ─────────────────────────────────────────────────
let winningTile = null;      // { tile, handIndex } — the chosen winning tile
let lastCalculated = null;   // fingerprint of the hand when Calculate was last run
let calcDirty = true;        // true = hand changed since last calc

function handFingerprint() {
  return JSON.stringify({
    hand: hand.map(t => t.key),
    open: openSets.map(s => s.tiles.map(t => t.key).join(',')),
    hidden: hiddenSets.map(s => s.tiles.map(t => t.key).join(',')),
    win: winningTile ? winningTile.tile.key : null
  });
}

function updateWinButtons() {
  const slots = hiddenHandSize();
  const handFull = hand.length === slots;
  const pickBtn = document.getElementById('pickWinBtn');
  const calcBtn = document.getElementById('calculateBtn');
  pickBtn.disabled = !handFull;
  calcBtn.disabled = !(handFull && winningTile !== null);
}

function markHandDirty() {
  // Called whenever hand changes — clears result and resets winning tile
  const prev = winningTile;                                                         // { tile, handIndex}
  winningTile = null; 
  pairSets = [];
  calcDirty = true;
  combineSets = [];
  document.getElementById('calculateResult').innerHTML = '';
  closeWinPicker();
  updateWinButtons();
  // If we had a winning tile highlighted, re-render to remove the highlight
  if (prev !== null) renderHand();
}

function startPickWinTile() {
  const panel = document.getElementById('winPickerPanel');
  const body = document.getElementById('winPickerBody');

  // Toggle off if already open
  if (panel.style.display !== 'none') { closeWinPicker(); return; }

  body.innerHTML = '';

  // ── Build the full list of named sets across the entire hand ──
  // Each entry: { label, source:'hand'|'open'|'hidden', setIndex, tiles }
  // For the hidden hand we first try to decompose into sets + pair,
  // then fall back to showing the whole hidden hand as one group.

  const allSections = [];

  // 1. Open sets
  openSets.forEach((set, si) => {
    allSections.push({
      label: `Open ${set.type.toUpperCase()} · ${set.tiles.map(t => t.name).join(' ')}`,
      source: 'open',
      setIndex: si,
      tiles: set.tiles
    });
  });

  // 2. Hidden declared sets
  hiddenSets.forEach((set, si) => {
    const lbl = set.type === 'gang' ? 'AN GANG' : set.type === 'chow' ? 'AN CHOW' : 'AN PENG';
    allSections.push({
      label: `${lbl} · ${set.tiles.map(t => t.name).join(' ')}`,
      source: 'hidden',
      setIndex: si,     // index within hiddenSets[]
      tiles: set.tiles
    });
  });

  // 3. Hidden hand — decompose into sets + pair if possible
  const decomposed = decomposeHand(hand);
  if (decomposed) {
    decomposed.forEach((group, gi) => {
      const typeLabel = group.type === 'pair' ? 'Pair'
        : group.type === 'pung' ? 'Pung'
          : group.type === 'chow' ? 'Chow'
            : group.type === 'gang' ? 'Gang'
              : 'Tiles';
      allSections.push({
        label: `${typeLabel} · ${group.tiles.map(t => t.name).join(' ')}`,
        source: 'hand-group',
        groupIndex: gi,
        tiles: group.tiles
      });
    });
  } else {
    // Can't decompose — just show the raw hidden hand as one flat group
    allSections.push({
      label: 'Hidden Hand',
      source: 'hand-raw',
      tiles: hand
    });
  }

  // ── Render each section ──
  allSections.forEach((section, si) => {
    const sectionDiv = document.createElement('div');
    sectionDiv.className = 'win-picker-section';

    // Section header — clickable area expands/collapses
    const header = document.createElement('div');
    header.className = 'win-picker-section-header';
    header.textContent = section.label;

    const tilesRow = document.createElement('div');
    tilesRow.className = 'win-picker-section-tiles';
    tilesRow.style.display = 'none'; // collapsed by default

    header.onclick = () => {
      const isOpen = tilesRow.style.display !== 'none';
      // Collapse all other sections first
      body.querySelectorAll('.win-picker-section-tiles').forEach(r => r.style.display = 'none');
      body.querySelectorAll('.win-picker-section-header').forEach(h => h.classList.remove('expanded'));
      if (!isOpen) {
        tilesRow.style.display = 'flex';
        header.classList.add('expanded');
      }
    };

    section.tiles.forEach((tile, ti) => {
      const div = document.createElement('div');
      div.className = 'win-pick-tile';

      // Mark currently selected winning tile
      if (winningTile &&
        winningTile.sectionSource === section.source &&
        winningTile.sectionIndex === si &&
        winningTile.tileIndex === ti) {
        div.classList.add('win-selected');
      }

      div.textContent = tile.emoji;
      div.title = tile.name;
      div.onclick = () => selectWinTile(tile, section, si, ti, div);
      tilesRow.appendChild(div);
    });

    sectionDiv.appendChild(header);
    sectionDiv.appendChild(tilesRow);
    body.appendChild(sectionDiv);
  });

  panel.style.display = 'block';
}

function selectWinTile(tile, section, sectionIndex, tileIndex, el) {
  winningTile = {
    tile,
    sectionSource: section.source,
    sectionIndex,                      // global picker index (for highlight matching in picker)
    setIndex: section.setIndex ?? null, // index within openSets[] or hiddenSets[] specifically
    tileIndex,
    sectionLabel: section.label
  };

  // GENERATE TAG FOR THE PAIR
  pairSets = []           // emptying the pairSets everytime we select
  const counts = {};
  hand.forEach(t => {counts[t.key] = (counts[t.key] || 0) + 1;});       // if counts[t.key] doesnt exist set equals 0, if it exsits use the existing one. AND BOTH ADD 1 for the counting
  if (hand.length == 2 && Object.keys(counts).length == 1) {
    // pairSets.push({tiles: hand, type: "pair", setTags: generateSetTags(hand, "pair")});
    const objPair = {tiles: hand, type: "pair", setTags: generateSetTags(hand, "pair")}
    pairSets.push(objPair);

    // if the hand is 14 and every counts are divisiable by 2 (2 or 4 counts) >>>> 2 counts make 1 obj, 4 counts make 2 objs. 
  } 
  else if (hand.length == 14 && Object.values(counts).every(count => count % 2 == 0)) {
    Object.entries(counts).forEach(([key, value]) => {
      const pairCount = value/2;                              // 2 or 4
      const matchingTiles = hand.filter(t => t.key == key);   // 4 or 2 tiles 
      const pairTiles = matchingTiles.slice(0, 2);
      const pairObj = {tiles: pairTiles, type: "pair", setTags: generateSetTags(pairTiles, "pair")}
      pairSets.push(pairObj);
      if (pairCount == 2) {
        pairSets.push(pairObj);
      }
      // const samePairCount = Math.floor(value/2);            // 1 pair returns 1, 2 pair returns 2
      // const handKeyTile = hand.find(t => hand[t].key == key);
      // const handPairTiles = [handKeyTile, handKeyTile];
      // for (let i = 0; i < value/2; i++) {
      //   const objPair = {tiles: handPairTiles, type: "pair", setTags: generateSetTags(handPairTiles, "pair")};
      //   pairSets.push(objPair);
      // }
    }) 
  }


  // const pairKey = Object.keys(counts).find(k => counts[k] === 2);
  // if (pairKey) {
  //   const pairTiles = hand.filter(t => t.key === pairKey);
  //   pairSets = generateSetTags(pairTiles, 'pair');
  // }

  calcDirty = true;
  document.getElementById('calculateResult').innerHTML = '';

  // Update highlights in picker
  document.querySelectorAll('.win-pick-tile').forEach(d => d.classList.remove('win-selected'));
  el.classList.add('win-selected');

  updateWinButtons();
  renderHand();
  renderPlayedRow();
  closeWinPicker();
}

function closeWinPicker() {
  document.getElementById('winPickerPanel').style.display = 'none';
}

// ─── Hand decomposition for the picker ───────────────────────────────────────
// Returns array of { type:'pair'|'pung'|'chow'|'gang', tiles } or null if no valid decomposition
function decomposeHand(tiles) {
  if (tiles.length === 0) return [];

  const sorted = [...tiles].sort((a, b) => {
    const gOrder = { man: 0, pin: 1, sou: 2, winds: 3, dragons: 4 };
    const ga = gOrder[a.group] ?? 5, gb = gOrder[b.group] ?? 5;
    if (ga !== gb) return ga - gb;
    return a.name.localeCompare(b.name);
  });

  // Try pair first (for the final 2 tiles), then sets
  const result = [];
  const found = decomposeRecursive(sorted, result);
  return found ? result : null;
}

function decomposeRecursive(tiles, result) {
  if (tiles.length === 0) return true;

  const first = tiles[0];

  // Try pair (only valid as the last group of 2)
  if (tiles.length === 2 && tiles[0].key === tiles[1].key) {
    result.push({ type: 'pair', tiles: [tiles[0], tiles[1]] });
    return true;
  }

  // Try pung (3 identical)
  if (tiles.length >= 3) {
    const pungIdx = [0];
    for (let i = 1; i < tiles.length && pungIdx.length < 3; i++) {
      if (tiles[i].key === first.key) pungIdx.push(i);
    }
    if (pungIdx.length === 3) {
      const group = pungIdx.map(i => tiles[i]);
      const rest = tiles.filter((_, i) => !pungIdx.includes(i));
      result.push({ type: 'pung', tiles: group });
      if (decomposeRecursive(rest, result)) return true;
      result.pop();
    }

    // Try gang (4 identical) — only if declared gang exists
    const gangIdx = [];
    for (let i = 0; i < tiles.length && gangIdx.length < 4; i++) {
      if (tiles[i].key === first.key) gangIdx.push(i);
    }
    if (gangIdx.length === 4) {
      const group = gangIdx.map(i => tiles[i]);
      const rest = tiles.filter((_, i) => !gangIdx.includes(i));
      result.push({ type: 'gang', tiles: group });
      if (decomposeRecursive(rest, result)) return true;
      result.pop();
    }
  }

  // Try chow (3 consecutive, same suited group)
  const suitedGroups = ['man', 'pin', 'sou'];
  if (suitedGroups.includes(first.group)) {
    const n = parseInt(first.name);
    if (!isNaN(n) && n <= 7) {
      const need = [n + 1, n + 2];
      const chowIdx = [0];
      for (const nv of need) {
        const fi = tiles.findIndex((t, i) =>
          !chowIdx.includes(i) && t.group === first.group && parseInt(t.name) === nv
        );
        if (fi === -1) { chowIdx.length = 0; break; }
        chowIdx.push(fi);
      }
      if (chowIdx.length === 3) {
        const group = chowIdx.map(i => tiles[i]);
        const rest = tiles.filter((_, i) => !chowIdx.includes(i));
        result.push({ type: 'chow', tiles: group });
        if (decomposeRecursive(rest, result)) return true;
        result.pop();
      }
    }
  }

  // Try treating first two as pair and rest as pure sets
  if (tiles.length >= 2 && tiles[0].key === tiles[1].key && tiles.length > 2) {
    const pairGroup = [tiles[0], tiles[1]];
    const rest = tiles.slice(2);
    if (rest.length % 3 === 0) {
      const restResult = [];
      if (decomposeRecursive(rest, restResult)) {
        result.push({ type: 'pair', tiles: pairGroup }, ...restResult);
        return true;
      }
    }
  }

  return false;
}

// ─── Standard hand validator ─────────────────────────────────────────────────
// Checks if the hidden hand tiles (excluding already-declared sets) form
// valid sets (chow/peng/gang) + exactly one pair
function isStandardWin() {
  // Collect ALL tiles: hidden hand + open sets + hidden declared sets
  // We need 4 sets + 1 pair across everything
  const allSets = [...openSets, ...hiddenSets]; // already validated as sets
  const remaining = [...hand]; // still need to form sets + pair from this

  // Try to find 1 pair + N chows/pungs from `remaining`
  return findSetsAndPair(remaining);
}

function findSetsAndPair(tiles) {
  if (tiles.length === 0) return false;
  if (tiles.length === 2) {
    return tiles[0].key === tiles[1].key; // must be a pair
  }
  if (tiles.length % 3 !== 2) return false; // must be N sets + 1 pair

  // Sort tiles for deterministic processing
  const sorted = [...tiles].sort((a, b) => {
    const gOrder = { man: 0, pin: 1, sou: 2, winds: 3, dragons: 4 };
    const ga = gOrder[a.group] ?? 5, gb = gOrder[b.group] ?? 5;
    if (ga !== gb) return ga - gb;
    return a.name.localeCompare(b.name);
  });

  return tryExtract(sorted);
}

function tryExtract(tiles) {
  if (tiles.length === 0) return false;
  if (tiles.length === 2) return tiles[0].key === tiles[1].key;

  const first = tiles[0];

  // Option A: first tile is part of a pung
  const pungIdx = [0];
  for (let i = 1; i < tiles.length && pungIdx.length < 3; i++) {
    if (tiles[i].key === first.key) pungIdx.push(i);
  }
  if (pungIdx.length === 3) {
    const rest = tiles.filter((_, i) => !pungIdx.includes(i));
    if (tryExtract(rest)) return true;
  }

  // Option B: first tile is part of a pair (only for the final pair)
  if (tiles.length === 2 && tiles[0].key === tiles[1].key) return true;

  // Option C: first tile starts a chow (only numbered suited tiles)
  const suitedGroups = ['man', 'pin', 'sou'];
  if (suitedGroups.includes(first.group)) {
    const n = parseInt(first.name);
    if (!isNaN(n) && n <= 7) {
      // Find n+1 and n+2 in same group
      const need = [n + 1, n + 2];
      const indices = [0];
      for (const nv of need) {
        const fi = tiles.findIndex((t, i) =>
          !indices.includes(i) && t.group === first.group && parseInt(t.name) === nv
        );
        if (fi === -1) { indices.length = 0; break; }
        indices.push(fi);
      }
      if (indices.length === 3) {
        const rest = tiles.filter((_, i) => !indices.includes(i));
        if (tryExtract(rest)) return true;
      }
    }
  }

  // Option D: treat first two tiles as pair and try rest as sets
  if (tiles.length >= 2 && tiles[0].key === tiles[1].key) {
    const rest = tiles.slice(2);
    if (rest.length > 0 && rest.length % 3 === 0 && tryExtractSetsOnly(rest)) return true;
  }

  return false;
}

function tryExtractSetsOnly(tiles) {
  if (tiles.length === 0) return true;
  if (tiles.length % 3 !== 0) return false;

  const sorted = [...tiles].sort((a, b) => {
    const gOrder = { man: 0, pin: 1, sou: 2, winds: 3, dragons: 4 };
    const ga = gOrder[a.group] ?? 5, gb = gOrder[b.group] ?? 5;
    if (ga !== gb) return ga - gb;
    return a.name.localeCompare(b.name);
  });

  const first = sorted[0];

  // Try pung
  const pungIdx = [0];
  for (let i = 1; i < sorted.length && pungIdx.length < 3; i++) {
    if (sorted[i].key === first.key) pungIdx.push(i);
  }
  if (pungIdx.length === 3) {
    const rest = sorted.filter((_, i) => !pungIdx.includes(i));
    if (tryExtractSetsOnly(rest)) return true;
  }

  // Try chow
  const suitedGroups = ['man', 'pin', 'sou'];
  if (suitedGroups.includes(first.group)) {
    const n = parseInt(first.name);
    if (!isNaN(n) && n <= 7) {
      const need = [n + 1, n + 2];
      const indices = [0];
      for (const nv of need) {
        const fi = sorted.findIndex((t, i) =>
          !indices.includes(i) && t.group === first.group && parseInt(t.name) === nv
        );
        if (fi === -1) { indices.length = 0; break; }
        indices.push(fi);
      }
      if (indices.length === 3) {
        const rest = sorted.filter((_, i) => !indices.includes(i));
        if (tryExtractSetsOnly(rest)) return true;
      }
    }
  }

  return false;
}

function calculateScore() {
  if (!winningTile) return;
  combineSets = [];
  combineSets = [...openSets, ...hiddenSets];
  const fp = handFingerprint();
  if (!calcDirty && fp === lastCalculated) return; // no changes, skip

  const result = document.getElementById('calculateResult');
  const allTiles = [...hand, ...openSets.flatMap(s => s.tiles), ...hiddenSets.flatMap(s => s.tiles)];

  // Check special hands first
  const matched = [];
  for (const hd of HANDS) {
    try { if (hd.check(allTiles)) matched.push(hd); } catch (e) { }
  }

  const isSpecial = matched.length > 0;
  const isStandard = isStandardWin();

  if (!isSpecial && !isStandard) {
    result.innerHTML = `<div class="calc-invalid">✕ Not a winning hand</div>`;
    calcDirty = false;
    lastCalculated = fp;
    return;
  }

  const handPts = matched.reduce((s, h) => s + h.pts, 0);
  const bonusPts = bonusHand.length;
  const totalPts = handPts + bonusPts;

  const nameList = matched.length > 0
    ? matched.map(h => `${h.name} <span style="color:var(--accent)">(${h.pts})</span>`).join('<br>')
    : '<span style="opacity:.6">Standard hand (sets + pair)</span>';

  const winLine = winningTile
    ? `<div class="calc-score-sub" style="margin-top:4px;color:var(--text2)">Winning tile: ${winningTile.tile.name} · from ${winningTile.sectionLabel}</div>`
    : '';

  const bonusLine = bonusPts > 0
    ? `<div class="calc-score-sub">+ ${bonusPts} bonus tile${bonusPts !== 1 ? 's' : ''}</div>` : '';

  result.innerHTML = `
    <div class="calc-valid">
      <div class="calc-score-val">${totalPts} pts</div>
      <div class="calc-score-sub">Total Score</div>
      ${bonusLine}
      ${winLine}
      <div class="calc-hand-names" title="testing">${nameList}</div>
    </div>
  `;

  calcDirty = false;
  lastCalculated = fp;
}

function evaluateHand() {
  // Legacy evaluate — now just updates button states, result is driven by Calculate
  updateWinButtons();
}

// ─── Settings ─────────────────────────────────────────────────────────────────
function openSettings() {
  document.getElementById('settingsPanel').classList.add('open');
  document.getElementById('overlay').classList.add('open');
}
function closeSettings() {
  document.getElementById('settingsPanel').classList.remove('open');
  document.getElementById('overlay').classList.remove('open');
}
function setTheme(theme, el) {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelectorAll('.theme-box').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
}
function setSize(val) {
  document.documentElement.style.setProperty('--content-scale', val / 100);
  document.getElementById('sizeValLabel').textContent = val + '%';
}

// ─── Nav ──────────────────────────────────────────────────────────────────────
function setNav(el) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  el.classList.add('active');
}

// ─── Save / Rule of Thumb ─────────────────────────────────────────────────────
let savedHands = JSON.parse(localStorage.getItem('jcMahjongHands') || '[]');

function saveHand() {
  const nb = getNonBonus(hand);
  if (nb.length < 14) { alert('Complete your 14-tile hand first!'); return; }
  const entry = { tiles: hand.map(t => t.emoji + t.name), date: new Date().toLocaleString() };
  savedHands.push(entry);
  localStorage.setItem('jcMahjongHands', JSON.stringify(savedHands));
  const btn = document.querySelector('.action-btn.primary');
  btn.textContent = '✓ Saved!';
  setTimeout(() => btn.textContent = '⬇ Save My Winning', 2000);
}

function showRuleThumb() {
  const rules = [
    "🏅 Minimum winning score: 8 points",
    "🀄 Chow = 3 consecutive tiles same suit",
    "🀅 Pung = 3 identical tiles",
    "🀆 Kong = 4 identical tiles",
    "👑 Pair = 2 identical tiles (eyes)",
    "📐 Standard hand = 4 sets + 1 pair (14 tiles)",
    "🌸 Bonus flowers/seasons add 1pt each",
    "✋ Concealed hand bonus: +2pts",
    "🎯 Self-drawn win bonus: +1pt",
    "💎 Highest hand: 88pts (e.g. Thirteen Orphans)",
  ];
  alert('RULE OF THUMB\n\n' + rules.join('\n'));
}

// ─── Init ─────────────────────────────────────────────────────────────────────
buildPicker();
renderHand();
renderBonusHand();
renderPlayedRow();
renderSuggestions();