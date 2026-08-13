import type { Player } from '../types';
import i18n from '../i18n';

export function getResignResult(resigningPlayer: Player): string {
  return resigningPlayer === 'black' ? 'W+R' : 'B+R';
}

export function getResignWinnerLabel(resigningPlayer: Player): string {
  return resigningPlayer === 'black' ? i18n.t('common.white') : i18n.t('common.black');
}

export function getPlayerLabel(player: Player): string {
  return player === 'black' ? i18n.t('common.black') : i18n.t('common.white');
}
