import {
  expect,
  getChildAtIndex,
} from '../utils.js';

import {
  animate,
  createTimeline,
  utils,
} from '../../dist/modules/index.js';

import {
  valueTypes,
} from '../../dist/modules/core/consts.js';

const colors = {
  from: {
    rgb: {
      input: {
        HEX3: '#f99',
        HEX6: '#ff9999',
        RGB: 'rgb(255, 153, 153)',
        HSL: 'hsl(0, 100%, 80%)',
      },
      output: [255, 153, 153, 1]
    },
    rgba: {
      input: {
        HEX3A: '#f999',
        HEX6A: '#ff999999',
        RGBA: 'rgba(255, 153, 153, .6)',
        HSLA: 'hsla(0, 100%, 80%, .6)',
      },
      output: [255, 153, 153, .6]
    }
  },
  to: {
    rgb: {
      input: {
        HEX3: '#0FF',
        HEX6: '#00FFFF',
        RGB: 'rgb(0, 255, 255)',
        HSL: 'hsl(180, 100%, 50%)',
      },
      output: [0, 255, 255, 1]
    },
    rgba: {
      input: {
        HEX3A: '#0FFC',
        HEX6A: '#00FFFFCC',
        RGBA: 'rgba(0, 255, 255, .8)',
        HSLA: 'hsla(180, 100%, 50%, .8)',
      },
      output: [0, 255, 255, .8]
    }
  },
}

function createColorTest(testName, inFrom, inTo, outFrom, outTo, fromType, toType) {
  return test(testName, () => {
    const [ targetEl ] = utils.$('#target-id');
    const animation = animate(targetEl, { color: [inFrom, inTo], autoplay: false });
    expect(getChildAtIndex(animation, 0)._fromNumbers).to.deep.equal(outFrom);
    expect(getChildAtIndex(animation, 0)._valueType).to.deep.equal(valueTypes.COLOR);
    expect(getChildAtIndex(animation, 0)._toNumbers).to.deep.equal(outTo);
    if (fromType === 'rgba') {
      expect(targetEl.style.color).to.equal(`rgba(${outFrom[0]}, ${outFrom[1]}, ${outFrom[2]}, ${outFrom[3]})`);
    } else {
      expect(targetEl.style.color).to.equal(`rgb(${outFrom[0]}, ${outFrom[1]}, ${outFrom[2]})`);
    }
    animation.seek(animation.duration);
    if (toType === 'rgba') {
      expect(targetEl.style.color).to.equal(`rgba(${outTo[0]}, ${outTo[1]}, ${outTo[2]}, ${outTo[3]})`);
    } else {
      expect(targetEl.style.color).to.equal(`rgb(${outTo[0]}, ${outTo[1]}, ${outTo[2]})`);
    }
  });
}

function createColorTestsByType(fromType, toType) {
  for (let inputFromName in colors.from[fromType].input) {
    const inputFromValue = colors.from[fromType].input[inputFromName];
    const outputFromValue = colors.from[fromType].output;
    for (let inputToName in colors.to[toType].input) {
      const inputToValue = colors.to[toType].input[inputToName];
      const outputToValue = colors.to[toType].output;
      const testName = 'Convert ' + inputFromName + ' to ' + inputToName;
      createColorTest(testName, inputFromValue, inputToValue, outputFromValue, outputToValue, fromType, toType);
    }
  }
}

const domColorInputs = {
  rgb: {
    HEX: { input: '#FF4B4B', output: [255, 75, 75, 1] },
    RGB: { input: 'rgb(255, 168, 40)', output: [255, 168, 40, 1] },
    HSL: { input: 'hsl(44, 100%, 59%)', output: [255, 199, 46, 1] },
  },
  rgba: {
    HEXA: { input: '#FF4B4B33', output: [255, 75, 75, .2] },
    RGBA: { input: 'rgba(255, 168, 40, .2)', output: [255, 168, 40, .2] },
    HSLA: { input: 'hsla(44, 100%, 59%, .2)', output: [255, 199, 46, .2] },
  },
};

const domColorProperties = ['background', 'color', 'backgroundColor', 'borderColor'];

function createColorConversionFromDOMTest(property, colorType, colorName) {
  const { input, output } = domColorInputs[colorType][colorName];
  const testName = `Animate ${property} to ${colorName}`;
  return test(testName, () => {
    const [ targetEl ] = utils.$('#target-id');
    const animation = animate(targetEl, { [property]: input, autoplay: false });
    expect(getChildAtIndex(animation, 0)._valueType).to.equal(valueTypes.COLOR);
    expect(getChildAtIndex(animation, 0)._toNumbers).to.deep.equal(output);
    animation.seek(animation.duration);
    if (colorType === 'rgba') {
      expect(targetEl.style[property]).to.equal(`rgba(${output[0]}, ${output[1]}, ${output[2]}, ${output[3]})`);
    } else {
      expect(targetEl.style[property]).to.equal(`rgb(${output[0]}, ${output[1]}, ${output[2]})`);
    }
  });
}

function createColorConversionFromDOMTests() {
  domColorProperties.forEach(property => {
    for (let colorType in domColorInputs) {
      for (let colorName in domColorInputs[colorType]) {
        createColorConversionFromDOMTest(property, colorType, colorName);
      }
    }
  });
}

// Mirrors the engine's gamma-correct sqrt-lerp on sRGB 0-255 channels (see src/core/render.js). Used to derive expected channel values without hard-coded magic numbers. CSS targets don't go through the sRGB->linear setter conversion, so the rounded sqrt-lerp output is what ends up in the rgba string written to style.
const sqrtLerpChannel = (from255, to255, t) => Math.round(Math.sqrt(from255 * from255 * (1 - t) + to255 * to255 * t));

suite('Colors', () => {
  test('boxShadow should not be parsed as color value', () => {
    const [ targetEl ] = utils.$('#target-id');
    targetEl.style.boxShadow = `0px 0px 6px red`;
    const computedShadowA = getComputedStyle(targetEl).boxShadow;
    targetEl.style.boxShadow = `inset 0px 0px 20px yellow`;
    const computedShadowB = getComputedStyle(targetEl).boxShadow;
    // computedShadowA: 'rgb(255, 0, 0) 0px 0px 6px 0px'; computedShadowB: 'rgb(255, 255, 0) 0px 0px 20px 0px inset';
    const animation = animate(targetEl, { boxShadow: [computedShadowA, computedShadowB], autoplay: false });
    expect(getChildAtIndex(animation, 0)._valueType).to.equal(valueTypes.COMPLEX); // Fails and return valueTypes.COLOR
  });
  createColorConversionFromDOMTests();
  createColorTestsByType('rgb', 'rgb');
  createColorTestsByType('rgb', 'rgba');
  createColorTestsByType('rgba', 'rgb');
  createColorTestsByType('rgba', 'rgba');

  test('Keeps alpha opaque when animating a color by a relative zero value', () => {
    const [ targetEl ] = utils.$('#target-id');
    targetEl.style.backgroundColor = 'rgb(255, 0, 0)';
    const animation = animate(targetEl, { backgroundColor: '+=0', autoplay: false });
    expect(getChildAtIndex(animation, 0)._valueType).to.equal(valueTypes.COLOR);
    expect(getChildAtIndex(animation, 0)._toNumbers).to.deep.equal([0, 0, 0, 1]);
    animation.seek(animation.duration);
    expect(targetEl.style.backgroundColor).to.equal('rgb(0, 0, 0)');
  });

  test('Defaults alpha to opaque when animating a color from a number value', () => {
    const [ targetEl ] = utils.$('#target-id');
    const animation = animate(targetEl, { color: [0, '#ff0000'], autoplay: false });
    expect(getChildAtIndex(animation, 0)._valueType).to.equal(valueTypes.COLOR);
    expect(getChildAtIndex(animation, 0)._fromNumbers).to.deep.equal([0, 0, 0, 1]);
    expect(targetEl.style.color).to.equal('rgb(0, 0, 0)');
    animation.seek(animation.duration);
    expect(targetEl.style.color).to.equal('rgb(255, 0, 0)');
  });

  test('Timeline color sibling chain: each add starts from the previous add end-color', () => {
    const [ targetEl ] = utils.$('#target-id');
    targetEl.style.backgroundColor = 'rgb(0, 0, 0)';
    const tl = createTimeline({ autoplay: false, defaults: { duration: 100, ease: 'linear' } })
      .add(targetEl, { backgroundColor: '#ff0000' })
      .add(targetEl, { backgroundColor: '#00ff00' })
      .add(targetEl, { backgroundColor: '#0000ff' });
    tl.seek(100);
    expect(targetEl.style.backgroundColor).to.equal('rgb(255, 0, 0)');
    tl.seek(150);
    const midRG_R = sqrtLerpChannel(255, 0, 0.5);
    const midRG_G = sqrtLerpChannel(0, 255, 0.5);
    expect(targetEl.style.backgroundColor).to.equal(`rgb(${midRG_R}, ${midRG_G}, 0)`);
    tl.seek(200);
    expect(targetEl.style.backgroundColor).to.equal('rgb(0, 255, 0)');
    tl.seek(250);
    const midGB_G = sqrtLerpChannel(255, 0, 0.5);
    const midGB_B = sqrtLerpChannel(0, 255, 0.5);
    expect(targetEl.style.backgroundColor).to.equal(`rgb(0, ${midGB_G}, ${midGB_B})`);
    tl.seek(300);
    expect(targetEl.style.backgroundColor).to.equal('rgb(0, 0, 255)');
  });

  test('Timeline color replace composition: overlapping add overrides previous', () => {
    const [ targetEl ] = utils.$('#target-id');
    targetEl.style.backgroundColor = 'rgb(0, 0, 0)';
    const tl = createTimeline({ autoplay: false, defaults: { duration: 200, ease: 'linear' } })
      .add(targetEl, { backgroundColor: '#ff0000' })
      .add(targetEl, { backgroundColor: '#00ff00', duration: 100 }, '-=100');
    // First add at 25% of its 200ms updateDuration before the override kicks in.
    tl.seek(50);
    const earlyR = sqrtLerpChannel(0, 255, 0.25);
    expect(targetEl.style.backgroundColor).to.equal(`rgb(${earlyR}, 0, 0)`);
    // Override boundary at t=100 snapshots the first tween's mid-frame value (rounded by the rgba composition path) as the second tween's from-color.
    tl.seek(150);
    const overrideFromR = sqrtLerpChannel(0, 255, 0.5);
    const midR = sqrtLerpChannel(overrideFromR, 0, 0.5);
    const midG = sqrtLerpChannel(0, 255, 0.5);
    expect(targetEl.style.backgroundColor).to.equal(`rgb(${midR}, ${midG}, 0)`);
    tl.seek(tl.duration);
    expect(targetEl.style.backgroundColor).to.equal('rgb(0, 255, 0)');
  });
});

// Browsers serialize a computed color in the syntax it was authored in, so a
// `color-mix()` result or a relative color reaches the parser as `oklab()`,
// `oklch()`, or `color()`.
const modernColorInputs = {
  'oklch': { input: 'oklch(0.67079 0.21657 25.1938)', output: [255, 75, 75, 1] },
  'oklch with alpha': { input: 'oklch(0.67079 0.21657 25.1938 / 0.5)', output: [255, 75, 75, .5] },
  'oklch with none': { input: 'oklch(0.5 none none)', output: [99, 99, 99, 1] },
  'oklab': { input: 'oklab(0.968124 0.00133958 0.00319093)', output: [246, 244, 242, 1] },
  'color srgb': { input: 'color(srgb 1 0.294118 0.294118)', output: [255, 75, 75, 1] },
  'color srgb with percent alpha': { input: 'color(srgb 1 0 0 / 50%)', output: [255, 0, 0, .5] },
  'color srgb-linear': { input: 'color(srgb-linear 0.3 0.3 0.3)', output: [149, 149, 149, 1] },
  'color display-p3 out of gamut': { input: 'color(display-p3 1 0 0)', output: [255, 0, 0, 1] },
};

suite('Modern colors', () => {
  for (const name in modernColorInputs) {
    const { input, output } = modernColorInputs[name];
    test(`Parses ${name}`, () => {
      expect(utils.parseColor(input)).to.deep.equal(output);
    });
    test(`Animates to ${name}`, () => {
      const [ targetEl ] = utils.$('#target-id');
      const animation = animate(targetEl, { color: input, autoplay: false });
      expect(getChildAtIndex(animation, 0)._valueType).to.equal(valueTypes.COLOR);
      expect(getChildAtIndex(animation, 0)._toNumbers).to.deep.equal(output);
    });
  }

  test('Reads a computed modern color as the from value', () => {
    const [ targetEl ] = utils.$('#target-id');
    targetEl.style.color = 'oklch(0.67079 0.21657 25.1938)';
    const animation = animate(targetEl, { color: '#ffffff', autoplay: false });
    expect(getChildAtIndex(animation, 0)._valueType).to.equal(valueTypes.COLOR);
    expect(getChildAtIndex(animation, 0)._fromNumbers).to.deep.equal([255, 75, 75, 1]);
    animation.seek(animation.duration);
    expect(targetEl.style.color).to.equal('rgb(255, 255, 255)');
    targetEl.style.color = '';
  });

  test('Animates between modern color formats in sRGB and writes rgb values', () => {
    const [ targetEl ] = utils.$('#target-id');
    const animation = animate(targetEl, { color: ['oklch(70% 0.2 30)', 'color(display-p3 0 0.8 1)'], duration: 100, ease: 'linear', autoplay: false });
    animation.seek(50);
    expect(targetEl.style.color).to.equal('rgb(180, 162, 188)');
    animation.seek(100);
    expect(targetEl.style.color).to.equal('rgb(0, 208, 255)');
    animation.revert();
  });

  test('Clips a color outside sRGB to the nearest sRGB color', () => {
    const [ targetEl ] = utils.$('#target-id');
    const animation = animate(targetEl, { color: ['color(display-p3 1 0 0)', 'color(display-p3 0 1 0)'], duration: 100, ease: 'linear', autoplay: false });
    animation.seek(100);
    expect(targetEl.style.color).to.equal('rgb(0, 255, 0)');
    animation.revert();
  });

  test('A shadow with a modern color is not parsed as a color', () => {
    const [ targetEl ] = utils.$('#target-id');
    const animation = animate(targetEl, { boxShadow: ['oklch(0.67 0.22 25) 0px 0px 6px 0px', 'oklch(0.9 0.2 110) 0px 0px 20px 0px'], autoplay: false });
    expect(getChildAtIndex(animation, 0)._valueType).to.equal(valueTypes.COMPLEX);
  });

  test('Reads the turn, grad and rad units of a hue', () => {
    for (const color of ['hsl(0.5turn 100% 50%)', 'hsl(200grad 100% 50%)', 'hsl(3.14159265rad 100% 50%)']) {
      expect(utils.parseColor(color)).to.deep.equal([0, 255, 255, 1]);
    }
    expect(utils.parseColor('oklch(0.628 0.2577 0.0812turn)')).to.deep.equal(utils.parseColor('oklch(0.628 0.2577 29.232deg)'));
  });

  test('Clamps the channels and the alpha of a color like CSS', () => {
    expect(utils.parseColor('rgb(300, -20, 0)')).to.deep.equal([255, 0, 0, 1]);
    expect(utils.parseColor('rgba(255, 0, 0, 1.5)')).to.deep.equal([255, 0, 0, 1]);
    expect(utils.parseColor('rgba(255, 0, 0, -1)')).to.deep.equal([255, 0, 0, 0]);
    expect(utils.parseColor('hsl(0 200% 50%)')).to.deep.equal([255, 0, 0, 1]);
    expect(utils.parseColor('oklab(1.2 0 0 / 2)')).to.deep.equal([255, 255, 255, 1]);
  });

  test('Reads a color function with channels that are not numbers as black', () => {
    for (const color of ['hsl(a, b, c)', 'rgb(a, b, c)']) expect(utils.parseColor(color)).to.deep.equal([0, 0, 0, 1]);
  });

  test('Animates to a clamped color', () => {
    const target = { color: 'rgb(0, 0, 0)' };
    const animation = animate(target, { color: 'rgb(300, 0, 0)', duration: 100, ease: 'linear', autoplay: false });
    animation.seek(50);
    expect(target.color).to.equal('rgba(180,0,0,1)');
    animation.seek(100);
    expect(target.color).to.equal('rgba(255,0,0,1)');
    animation.cancel();
  });

  test('Animates from a color keyword of the inline style', () => {
    const [ targetEl ] = utils.$('#target-id');
    targetEl.style.color = 'red';
    const animation = animate(targetEl, { color: '#0000FF', duration: 100, ease: 'linear', autoplay: false });
    animation.seek(50);
    expect(targetEl.style.color).to.equal('rgb(180, 0, 180)');
    animation.revert();
    expect(targetEl.style.color).to.equal('red');
    targetEl.style.color = '';
  });
});

// The examples of the color value documentation.
const documentedColorInputs = {
  '#F44': [255, 68, 68, 1],
  '#FF4444': [255, 68, 68, 1],
  '#F443': [255, 68, 68, .2],
  '#FF444433': [255, 68, 68, .2],
  'rgb(255, 168, 40)': [255, 168, 40, 1],
  'rgb(255 168 40)': [255, 168, 40, 1],
  'rgba(255, 168, 40, .2)': [255, 168, 40, .2],
  'rgb(255 168 40 / .2)': [255, 168, 40, .2],
  'hsl(44, 100%, 59%)': [255, 199, 46, 1],
  'hsl(44 100% 59%)': [255, 199, 46, 1],
  'hsla(44, 100%, 59%, .2)': [255, 199, 46, .2],
  'hsl(44 100% 59% / .2)': [255, 199, 46, .2],
  'oklab(0.7 0.1 0.1)': [229, 127, 78, 1],
  'oklab(70% 0.1 0.1 / .5)': [229, 127, 78, .5],
  'oklch(0.7 0.2 30)': [255, 97, 77, 1],
  'oklch(70% 0.2 30 / .5)': [255, 97, 77, .5],
  'color(srgb 1 .3 .3)': [255, 77, 77, 1],
  'color(display-p3 0 .8 1)': [0, 208, 255, 1],
  'color(srgb-linear 1 0 0)': [255, 0, 0, 1],
};

suite('Documented colors', () => {
  for (const input in documentedColorInputs) {
    const output = documentedColorInputs[input];
    test(`Parses ${input}`, () => {
      expect(utils.parseColor(input)).to.deep.equal(output);
    });
    test(`Animates the color of an element to ${input}`, () => {
      const [ targetEl ] = utils.$('#target-id');
      const animation = animate(targetEl, { color: input, duration: 100, autoplay: false });
      animation.seek(100);
      const [r, g, b, a] = output;
      expect(targetEl.style.color).to.equal(a === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a})`);
      animation.revert();
    });
  }

  test('Reads named colors, transparent, lab, lch, hwb and other color spaces as black', () => {
    for (const input of ['red', 'aqua', 'transparent', 'lab(50% 40 59)', 'lch(50% 60 50)', 'hwb(0 0% 0%)', 'color(xyz 0.4 0.2 0.1)', 'color(rec2020 1 0 0)', 'color(a98-rgb 1 0 0)', 'color(prophoto-rgb 1 0 0)']) {
      expect(utils.parseColor(input), input).to.deep.equal([0, 0, 0, 1]);
    }
  });

  test('Mixes each channel as the square root of the mix of its squares', () => {
    const target = { color: '#FF0000' };
    const animation = animate(target, { color: '#00FF00', duration: 100, ease: 'linear', autoplay: false });
    animation.seek(50);
    expect(target.color).to.equal('rgba(180,180,0,1)');
    animation.cancel();
  });

  test('Mixes alpha linearly', () => {
    const target = { color: 'rgba(255, 0, 0, 0)' };
    const animation = animate(target, { color: 'rgba(255, 0, 0, 1)', duration: 100, ease: 'linear', autoplay: false });
    animation.seek(25);
    expect(target.color).to.equal('rgba(255,0,0,0.25)');
    animation.cancel();
  });

  test('Animates between two color formats', () => {
    const target = { color: '' };
    const animation = animate(target, { color: ['oklch(70% 0.2 30)', '#FF4444'], duration: 100, autoplay: false });
    animation.seek(100);
    expect(target.color).to.equal('rgba(255,68,68,1)');
    animation.cancel();
  });

  test('Returns a computed modern color from get in the rgba form', () => {
    const [ targetEl ] = utils.$('#target-id');
    targetEl.style.color = 'oklch(70% 0.2 30)';
    expect(utils.get(targetEl, 'color')).to.equal('rgba(255,97,77,1)');
    targetEl.style.color = '';
  });

  test('Returns a color computed to lab or lch from get as computed', () => {
    const [ targetEl ] = utils.$('#target-id');
    for (const [input, computed] of [['lab(50% 40 59)', 'lab(50 40 59)'], ['lch(50% 60 50)', 'lch(50 60 50)']]) {
      targetEl.style.color = input;
      expect(utils.get(targetEl, 'color')).to.equal(computed);
    }
    targetEl.style.color = '';
  });

});
