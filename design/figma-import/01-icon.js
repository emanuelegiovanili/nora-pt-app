// Icon — placeholder set for the lucide-react icons the app imports.
//
// One variant per icon, each a 16x16 dashed box whose inner layer is named
// icon/<lucide-name>. That name is the reconnection key: drop the real vectors
// in here once and every instance across the file follows.
//
// Pass this body to use_figma as-is.

const page = await figma.getNodeByIdAsync('210:40');
await figma.setCurrentPageAsync(page);
const section = await figma.getNodeByIdAsync('218:3');

const cloud = await figma.variables.getVariableByIdAsync('VariableID:212:12');
const textFaint = await figma.variables.getVariableByIdAsync('VariableID:213:11');
const paint = (v) => figma.variables.setBoundVariableForPaint(
  { type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v);

const ICONS = [
  'dumbbell', 'apple', 'settings', 'chevron-left', 'chevron-right', 'chevron-down',
  'chevron-up', 'check', 'x', 'search', 'plus', 'grip-vertical', 'pencil', 'copy',
  'sticky-note', 'log-out', 'layout-dashboard', 'users', 'calendar-days', 'trash-2',
];

const made = [];
for (const name of ICONS) {
  const frame = figma.createFrame();
  frame.name = `Name=${name}`;
  frame.resize(16, 16);
  frame.fills = [];
  frame.strokes = [paint(cloud)];
  frame.strokeWeight = 1;
  frame.dashPattern = [2, 2];
  frame.cornerRadius = 2;

  const dot = figma.createEllipse();
  dot.name = `icon/${name}`;
  dot.resize(6, 6);
  dot.x = 5;
  dot.y = 5;
  dot.fills = [paint(textFaint)];
  frame.appendChild(dot);

  made.push(figma.createComponentFromNode(frame));
}

const set = figma.combineAsVariants(made, section);
set.name = 'Icon';
set.description = 'Placeholder for lucide-react icons. Each variant is a 16x16 box whose inner layer is named icon/<lucide-name>, matching the import in code. Replace with real vectors here once and every instance updates.';
set.layoutMode = 'NONE';

const COLS = 5, CELL = 120, PAD = 40;
set.children.forEach((child, i) => {
  child.x = PAD + (i % COLS) * CELL;
  child.y = PAD + Math.floor(i / COLS) * 64;
});
set.resizeWithoutConstraints(PAD * 2 + COLS * CELL, PAD * 2 + Math.ceil(made.length / COLS) * 64);
set.x = 60;
set.y = 660;

return { setId: set.id, iconCount: made.length };
