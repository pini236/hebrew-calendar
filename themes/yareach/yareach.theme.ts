// "Yareach" (moon): the app's theme. "He made the moon for the appointed times, the sun knows its setting" (Psalms 104:19).
// The colours are the four materials of the Tabernacle: tekhelet (blue), argaman (purple-red), shani (scarlet) and
// linen white, with gold for candles and the sun. Two voices: Suez One says the date, Miriam Libre says the time.
// The checked settings live in yareach.settings.json; everything below wins over them.
// Build: npx astryx experimental theme compile themes/yareach/yareach.theme.ts
import {defineTheme} from '@astryxdesign/core/theme';
import {yareachSettings} from './yareach.settings';

export const yareachTheme = defineTheme({
  extends: yareachSettings,
  name: 'yareach',
  typography: {
    scale: {base: 16, ratio: 1.2},
    body: {family: 'Miriam Libre', fallbacks: "'Arial Hebrew', Arial, sans-serif"},
    heading: {family: 'Suez One', fallbacks: "'Miriam Libre', 'Times New Roman', serif", weight: '400'},
  },
  radius: {base: 4, multiplier: 1},
  tokens: {
    '--color-accent': ['#17409B', '#A9C2FF'],
    '--color-on-accent': ['#FFFFFF', '#0B1024'],
    '--color-accent-muted': ['#DCE6FB', '#1D2B57'],
    '--color-text-accent': ['#17409B', '#A9C2FF'],
    '--color-icon-accent': ['#17409B', '#A9C2FF'],
    '--color-background-body': ['#F4F6FB', '#0B1024'],
    '--color-background-surface': ['#FFFFFF', '#141B36'],
    '--color-background-card': ['#FFFFFF', '#141B36'],
    '--color-background-popover': ['#FFFFFF', '#1A2244'],
    '--color-background-muted': ['#E9EEF8', '#1A2244'],
    '--color-background-inverted': ['#10162F', '#EEF2FD'],
    '--color-text-primary': ['#10162F', '#EEF2FD'],
    '--color-text-secondary': ['#4B5273', '#A9B3D3'],
    '--color-text-disabled': ['#8088A5', '#6D769A'],
    '--color-icon-primary': ['#10162F', '#EEF2FD'],
    '--color-icon-secondary': ['#4B5273', '#A9B3D3'],
    '--color-border': ['#D7DEED', '#29335C'],
    '--color-border-emphasized': ['#7E89AB', '#6A77A6'],
    '--color-track': ['#C3CCE0', '#3A467A'],
    '--color-neutral': ['#E4EAF6', '#232E59'],
    '--color-error': ['#B8230E', '#FF8A73'],
    '--color-on-error': ['#FFFFFF', '#0B1024'],
    '--color-text-error': ['#B8230E', '#FF8A73'],
    '--size-element-sm': '36px',
    '--size-element-md': '44px',
    '--size-element-lg': '52px',
  },
  localTokens: {
    // the field behind the date, by the kind of day
    '--yr-tekhelet': ['#17409B', '#12307A'],
    '--yr-tekhelet-deep': ['#102F78', '#0C2259'],
    '--yr-argaman': ['#7D1436', '#5C0F29'],
    '--yr-argaman-deep': ['#5F0D28', '#430A1D'],
    '--yr-fast': ['#262C47', '#1B2140'],
    '--yr-fast-deep': ['#1A1F36', '#12172F'],
    '--yr-on-field': ['#FFFFFF', '#FFFFFF'],
    '--yr-on-field-2': ['#DCE5FA', '#D3DDF8'],
    '--yr-field-line': ['#FFFFFF40', '#FFFFFF33'],
    '--yr-field-tint': ['#FFFFFF1F', '#FFFFFF1A'],
    // the moon on paper: its lit part and its dark part
    '--yr-moon-lit': ['#FFFFFF', '#445596'],
    '--yr-moon-dark': ['#BCCAEB', '#1F2B58'],
    // now
    '--yr-shani': ['#C92C14', '#FF7A5E'],
    '--yr-shani-soft': ['#FBE5E0', '#43202A'],
    // candles and the sun
    '--yr-zahav': ['#F2B530', '#F5C04A'],
    '--yr-zahav-ink': ['#80530A', '#F5C04A'],
    '--yr-zahav-soft': ['#FDF2D6', '#3A3123'],
    // Shabbat and yom tov on paper
    '--yr-kodesh': ['#8A1B45', '#F79ABA'],
    '--yr-kodesh-soft': ['#F7E6EC', '#3A1B31'],
  },
  components: {
    button: {base: {borderRadius: 'var(--radius-full)', fontWeight: '700'}, 'variant:ghost': {color: 'var(--color-text-accent)'}},
    'switch-label': {base: {color: 'var(--color-text-primary)'}},
    'segmented-control': {base: {borderRadius: 'var(--radius-element)'}},
    'segmented-control-item': {selected: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)', fontWeight: '700'}},
  },
});
