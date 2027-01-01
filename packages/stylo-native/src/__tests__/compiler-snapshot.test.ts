/** Whether React Compiler 1.0.0 includes s.card, cond && s.row, and variant calls as deps in the `const s = useStyles(def)` sample. */
import { transformSync } from '@babel/core';

const SAMPLE = `
import { View } from 'react-native';
import { useStyles } from 'stylo-native';
import { styles } from './styles';
export function Card({ cond, tone, disabled, style }) {
  const s = useStyles(styles);
  return (
    <View style={[s.card, cond && s.row, style]}>
      <View style={s.button({ tone, disabled })} />
    </View>
  );
}
`;

function compile(src: string): string {
  const out = transformSync(src, {
    filename: 'Card.jsx',
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: ['jsx'] },
    plugins: [['babel-plugin-react-compiler', { target: '19' }]],
  });
  return out!.code!;
}

describe('React Compiler snapshot', () => {
  test('useStyles result s is reactive: s.card, cond && s.row, s.button(args) are included in memo deps', () => {
    const code = compile(SAMPLE);
    expect(code).toContain('_c(');
    expect(code).toMatch(/const s = useStyles\(styles\)/);
    expect(code).toMatch(/\$\[\d+\] !== s\.card/);
    expect(code).toMatch(/cond && s\.row/);
    expect(code).toMatch(/\$\[\d+\] !== (s|s\.button)\b/); // variant calls memoize on s (or s.button) + tone + disabled
    expect(code).toMatch(/\$\[\d+\] !== disabled/);
    expect(code).toMatch(/\$\[\d+\] !== tone/);
    expect(code).toMatch(/s\.button\(\{\s*tone,\s*disabled,?\s*\}\)/);
    expect(code).toMatchSnapshot();
  });

  test('control: module-scope read (styles.card) is not in deps (non-reactive)', () => {
    const code = compile(`
import { View } from 'react-native';
import { styles } from './styles';
export function Static({ cond }) {
  return <View style={[styles.card, cond && styles.row]} />;
}`);
    expect(code).not.toMatch(/!== styles\.card/);
  });
});
