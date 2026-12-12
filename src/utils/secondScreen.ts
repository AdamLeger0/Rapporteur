import { ActiveTab, ProjectorScene } from '../types/mun';

export interface ScreenLike {
  availLeft?: number;
  availTop?: number;
  availWidth?: number;
  availHeight?: number;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  isPrimary?: boolean;
  label?: string;
}

interface ScreenDetailsLike {
  screens: ScreenLike[];
}

export function selectPreferredProjectorScreen<T extends { isPrimary?: boolean }>(
  screens: T[]
): T | null {
  if (!Array.isArray(screens) || screens.length === 0) return null;
  const secondary = screens.find((s) => s.isPrimary === false);
  if (secondary) return secondary;
  if (screens.length > 1) return screens[1];
  return null;
}

export function resolveProjectedScene(
  scene: ProjectorScene,
  activeTab: ActiveTab
): Exclude<ProjectorScene, 'follow'> {
  if (scene !== 'follow') return scene;
  switch (activeTab) {
    case 'roll-call':
      return 'roll-call';
    case 'resolution-speakers':
      return 'resolution-speakers';
    case 'amendment-speakers':
      return 'amendment-speakers';
    case 'general-speakers':
      return 'general-speakers';
    case 'motions':
      return 'motions-caucus';
  }
}

export interface OpenSecondScreenResult {
  win: Window | null;
  targetLabel: string;
  usedSecondScreen: boolean;
  popupBlocked: boolean;
}

export async function openProjectorOnSecondScreen(
  existingWindow?: Window | null
): Promise<OpenSecondScreenResult> {
  if (existingWindow && !existingWindow.closed) {
    existingWindow.focus();
    return {
      win: existingWindow,
      targetLabel: 'Focused existing projector window',
      usedSecondScreen: true,
      popupBlocked: false,
    };
  }

  let left = (window.screen as ScreenLike).availLeft ?? 0;
  let top = (window.screen as ScreenLike).availTop ?? 0;
  let width = window.screen.availWidth || 1280;
  let height = window.screen.availHeight || 800;
  let usedSecondScreen = false;
  let targetLabel = 'Extended Display';

  // Try modern Window Management API for exact second monitor coordinates
  try {
    const winWithDetails = window as unknown as {
      getScreenDetails?: () => Promise<ScreenDetailsLike>;
    };
    if (typeof winWithDetails.getScreenDetails === 'function') {
      const details = await winWithDetails.getScreenDetails();
      const target = selectPreferredProjectorScreen(details.screens || []);
      if (target) {
        left = target.availLeft ?? target.left ?? left + width;
        top = target.availTop ?? target.top ?? 0;
        width = target.availWidth ?? target.width ?? 1280;
        height = target.availHeight ?? target.height ?? 800;
        usedSecondScreen = true;
        targetLabel = target.label ? `Monitor: ${target.label}` : 'Second Screen';
      }
    }
  } catch {
    // Permission denied or unsupported; fall back to extended screen heuristic
  }

  // Heuristic fallback when Window Management API is unavailable
  if (!usedSecondScreen) {
    const currentScreenLeft = (window.screen as ScreenLike).availLeft ?? 0;
    const screenExtended = (window.screen as unknown as { isExtended?: boolean }).isExtended;
    if (screenExtended || currentScreenLeft === 0) {
      left = currentScreenLeft + (window.screen.availWidth || 1280);
      usedSecondScreen = Boolean(screenExtended);
      targetLabel = screenExtended ? 'Extended Second Screen' : 'Second Screen Window';
    }
  }

  const projectorUrl = new URL(window.location.href);
  projectorUrl.hash = '#projector';

  const features = [
    `left=${Math.round(left)}`,
    `top=${Math.round(top)}`,
    `width=${Math.round(width)}`,
    `height=${Math.round(height)}`,
    'menubar=no',
    'toolbar=no',
    'location=no',
    'status=no',
    'resizable=yes',
    'scrollbars=yes',
  ].join(',');

  const win = window.open(projectorUrl.toString(), 'RapporteurProjector', features);
  if (!win) {
    return {
      win: null,
      targetLabel: 'Popup blocked by browser',
      usedSecondScreen: false,
      popupBlocked: true,
    };
  }

  try {
    win.moveTo(Math.round(left), Math.round(top));
    win.resizeTo(Math.round(width), Math.round(height));
    win.focus();
  } catch {
    // Some browsers restrict moveTo/resizeTo after open
  }

  return {
    win,
    targetLabel,
    usedSecondScreen,
    popupBlocked: false,
  };
}
