import type { StatusTheme, TrunkRibbonProfile } from '../model/roadmap-types.ts';

import type { StatusThemeOptions } from './theme-types.ts';

const CYBERPUNK_REVIEW_THEME: StatusTheme = {
  key: 'review',
  border: '#fcee0a',
  fill: '#26210f',
  text: '#fdf8b4',
  art: '#fcee0a',
  bar: '#fcee0a',
  trace: '#fcee0a',
  dashed: false,
};

const UNIFORM_TRUNK_RIBBON_PROFILE: TrunkRibbonProfile = {
  offsets: [-8, -4, 0, 4, 8],
  weights: [0.76, 0.9, 1, 0.9, 0.76],
  backingWidth: 20,
};

function getCyberpunkStatusTheme({
  done,
  total,
  needsReview = false,
  isNice = false,
  isTopicHub = false,
}: StatusThemeOptions): StatusTheme {
  if (needsReview) return CYBERPUNK_REVIEW_THEME;

  if (total === 0) {
    return {
      key: 'unmapped',
      border: isNice ? '#7c63a8' : '#414868',
      fill: isNice ? '#1e1a2e' : '#1a1b26',
      text: isNice ? '#9d8cc2' : '#565f89',
      art: isNice ? '#9d7cd8' : '#565f89',
      bar: isNice ? '#7c63a8' : '#414868',
      trace: isNice ? '#5c4980' : '#2f3549',
      dashed: true,
    };
  }

  if (done === 0) {
    if (isTopicHub && !isNice) {
      return {
        key: 'not_started',
        border: '#7aa2f7',
        fill: '#1c2338',
        text: '#c0caf5',
        art: '#7aa2f7',
        bar: '#7aa2f7',
        trace: '#5e81c9',
        dashed: false,
      };
    }

    return {
      key: 'not_started',
      border: isNice ? '#9d7cd8' : '#565f89',
      fill: isNice ? '#241e38' : '#24283b',
      text: isNice ? '#d5c6fb' : '#a9b1d6',
      art: isNice ? '#bb9af7' : '#787c99',
      bar: isNice ? '#9d7cd8' : '#565f89',
      trace: isNice ? '#7c63a8' : '#3b4261',
      dashed: false,
    };
  }

  if (done === total) {
    return {
      key: 'completed',
      border: '#9ece6a',
      fill: isNice ? '#1f242c' : '#1c2621',
      text: '#c0caf5',
      art: '#9ece6a',
      bar: '#9ece6a',
      trace: '#9ece6a',
      dashed: false,
    };
  }

  return {
    key: 'in_progress',
    border: isNice ? '#bb9af7' : '#7dcfff',
    fill: isNice ? '#282040' : '#1c2638',
    text: '#c0caf5',
    art: isNice ? '#bb9af7' : '#7dcfff',
    bar: isNice ? '#bb9af7' : '#7dcfff',
    trace: isNice ? '#bb9af7' : '#7dcfff',
    dashed: false,
  };
}

function getCyberpunkTrunkRibbonProfile(): TrunkRibbonProfile {
  return UNIFORM_TRUNK_RIBBON_PROFILE;
}

export {
  CYBERPUNK_REVIEW_THEME,
  getCyberpunkStatusTheme,
  getCyberpunkTrunkRibbonProfile,
};
