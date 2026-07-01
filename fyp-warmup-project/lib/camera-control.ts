let activeStop: (() => void) | null = null;

export function registerActiveCameraStop(stop: (() => void) | null) {
  activeStop = stop;
}

export function stopActiveCamera() {
  activeStop?.();
  activeStop = null;
}
