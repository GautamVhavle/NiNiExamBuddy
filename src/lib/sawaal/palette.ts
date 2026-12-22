import type { SawaalPalette } from './types'

/**
 * Sawaal's paper-sheet palette. The inside stays warm paper in both sets, so
 * the question-mark face and ink eyes keep their contrast in every theme; the
 * dark set lifts the shine, rule lines and floating particles for the three
 * night themes.
 */
export const SAWAAL_PALETTES: { light: SawaalPalette; dark: SawaalPalette } = {
  light: {
    outline: '#161A33',
    paper: '#FFF8EC',
    paperShine: '#FFFFFF',
    rule: '#C7D2FE',
    foldPink: '#F27C8A',
    foldPinkLight: '#FFB0BE',
    foldYellowLight: '#FFF3B0',
    foldYellow: '#FFD447',
    eye: '#161A33',
    iris: '#5C67A6',
    white: '#FFFFFF',
    question: '#161A33',
    questionDot: '#FFD447',
    blush: '#FFB0BE',
    heart: '#FF5C8A',
    heartLight: '#FFB3C8',
    tear: '#4FA3F7',
    zzz: '#7C88A8',
  },
  dark: {
    outline: '#0E1024',
    paper: '#FFF6E6',
    paperShine: '#FFFFFF',
    rule: '#B9C4F2',
    foldPink: '#FF8A97',
    foldPinkLight: '#FFC0CC',
    foldYellowLight: '#FFF7CC',
    foldYellow: '#FFE066',
    eye: '#0E1024',
    iris: '#7D88C8',
    white: '#FFFFFF',
    question: '#0E1024',
    questionDot: '#FFE066',
    blush: '#FFA9B8',
    heart: '#FF6B96',
    heartLight: '#FFC0D3',
    tear: '#6BB8FF',
    zzz: '#C9D0F5',
  },
}
