import { useColorScheme } from 'react-native';

const light = {
  isDark: false,
  bg: '#F6F7FB',
  card: '#FFFFFF',
  text: '#1B1E28',
  muted: '#6B7180',
  border: '#E3E6EE',
  primary: '#3B5BDB',
  primaryText: '#FFFFFF',
  /** Appointments with a time */
  event: '#3B5BDB',
  eventBg: '#EDF1FF',
  /** General todos without a time */
  todo: '#E8590C',
  todoBg: '#FFF1E6',
  done: '#A3A8B5',
  doneBg: '#F1F2F5',
  danger: '#E03131',
  confirmBg: '#FFF4D6',
  confirmBorder: '#F2C94C',
  today: '#3B5BDB',
};

const dark: typeof light = {
  isDark: true,
  bg: '#12141A',
  card: '#1C1F28',
  text: '#ECEEF4',
  muted: '#9AA0AE',
  border: '#2C303C',
  primary: '#748FFC',
  primaryText: '#0B0D12',
  event: '#91A7FF',
  eventBg: '#1F2640',
  todo: '#FFA94D',
  todoBg: '#3A2615',
  done: '#5C6170',
  doneBg: '#191B22',
  danger: '#FF6B6B',
  confirmBg: '#3A3015',
  confirmBorder: '#C9A227',
  today: '#748FFC',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
