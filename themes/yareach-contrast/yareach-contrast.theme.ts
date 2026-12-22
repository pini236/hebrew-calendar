// The app's "high contrast" setting: Yareach with darker text and lines and no light-grey text.
import {defineTheme} from '@astryxdesign/core/theme';
import {yareachTheme} from '../yareach/yareach.theme';

export const yareachContrastTheme = defineTheme({
  extends: yareachTheme,
  name: 'yareach-contrast',
  tokens: {
    '--color-accent': ['#0B2A73', '#CFDDFF'],
    '--color-text-accent': ['#0B2A73', '#CFDDFF'],
    '--color-icon-accent': ['#0B2A73', '#CFDDFF'],
    '--color-text-primary': ['#000000', '#FFFFFF'],
    '--color-icon-primary': ['#000000', '#FFFFFF'],
    '--color-text-secondary': ['#262B42', '#DDE4F8'],
    '--color-icon-secondary': ['#262B42', '#DDE4F8'],
    '--color-text-disabled': ['#4B5273', '#A9B3D3'],
    '--color-border': ['#7E89AB', '#7F8CBC'],
    '--color-border-emphasized': ['#4B5273', '#C0CBEB'],
    '--color-track': ['#6B7698', '#7F8CBC'],
    '--color-error': ['#8F1606', '#FFB3A3'],
    '--color-text-error': ['#8F1606', '#FFB3A3'],
  },
  localTokens: {
    '--yr-on-field-2': ['#FFFFFF', '#FFFFFF'],
    '--yr-field-line': ['#FFFFFFA6', '#FFFFFFA6'],
    '--yr-moon-dark': ['#A9BBE4', '#101736'],
    '--yr-shani': ['#9C1A05', '#FFA08B'],
    '--yr-zahav-ink': ['#5F3B00', '#FFD680'],
    '--yr-kodesh': ['#650F30', '#FFC2D6'],
  },
});
